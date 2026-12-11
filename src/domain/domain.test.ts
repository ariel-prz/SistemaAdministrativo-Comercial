import { describe, expect, it } from "vitest";
import {
  CardPayment,
  Cart,
  ConflictError,
  Customer,
  DomainError,
  InsufficientStockError,
  Invoice,
  IvaRate,
  LocalCalendar,
  Money,
  PaymentSimulator,
  Product,
  Recipe,
  ValidationError,
} from ".";

const product = (id: number, priceCents: number, active = true) =>
  new Product({
    id,
    categoryId: 1,
    name: `P${id}`,
    description: "",
    price: Money.of(priceCents),
    imageUrl: null,
    layerColor: null,
    active,
    featured: false,
  });

describe("Money", () => {
  it("es inmutable y opera en centavos", () => {
    const a = Money.of(150);
    expect(a.add(Money.of(50)).cents).toBe(200);
    expect(a.cents).toBe(150);
    expect(a.times(3).cents).toBe(450);
    expect(JSON.stringify({ a })).toBe('{"a":150}');
  });

  it("rechaza negativos y decimales", () => {
    expect(() => Money.of(-1)).toThrow();
    expect(() => Money.of(1.5)).toThrow();
    expect(() => Money.of(100).subtract(Money.of(101))).toThrow();
  });

  it("parsea texto de formulario", () => {
    expect(Money.parse("2,50").cents).toBe(250);
  });
});

describe("IvaRate", () => {
  it("desglosa al centavo", () => {
    const { subtotal, iva } = IvaRate.fromBps(1500).split(Money.of(250));
    expect(subtotal.cents + iva.cents).toBe(250);
    expect(subtotal.cents).toBe(217);
  });
});

describe("Cart", () => {
  it("suma líneas del mismo producto y calcula totales con IVA incluido", () => {
    const cart = new Cart().add(product(1, 115), 1).add(product(1, 115), 1).add(product(2, 230), 1);
    expect(cart.items()).toHaveLength(2);
    const t = cart.totals(IvaRate.default());
    expect(t.total.cents).toBe(460);
    expect(t.subtotal.cents + t.iva.cents).toBe(t.total.cents);
    expect(t.subtotal.cents).toBe(400);
  });

  it("no acepta productos inactivos ni carrito vacío", () => {
    expect(() => new Cart().add(product(1, 100, false))).toThrow(ValidationError);
    expect(() => new Cart().totals(IvaRate.default())).toThrow(ValidationError);
  });

  it("agrega los insumos de las recetas por insumo", () => {
    const cart = new Cart().add(product(1, 100), 2).add(product(2, 100), 1).add(product(3, 100), 1);
    const recipes = new Map([
      [1, new Recipe(1, [{ supplyId: 10, qty: 80 }, { supplyId: 20, qty: 1 }])],
      [2, new Recipe(2, [{ supplyId: 10, qty: 50 }])],
    ]);
    const needs = cart.supplyRequirements(recipes).sort((a, b) => a.supplyId - b.supplyId);
    expect(needs).toEqual([
      { supplyId: 10, qty: 210 },
      { supplyId: 20, qty: 2 },
    ]);
  });
});

describe("Recipe", () => {
  it("rechaza cantidades inválidas e insumos repetidos", () => {
    expect(() => new Recipe(1, [{ supplyId: 1, qty: 0 }])).toThrow(ValidationError);
    expect(() => new Recipe(1, [{ supplyId: 1, qty: 1 }, { supplyId: 1, qty: 2 }])).toThrow(ValidationError);
  });
});

describe("PaymentSimulator (Strategy)", () => {
  const sim = new PaymentSimulator();
  const total = Money.of(500);

  it("efectivo: calcula vuelto o rechaza si no cubre", () => {
    const ok = sim.process(total, { method: "efectivo", tenderedCents: 1000 });
    expect(ok.isApproved).toBe(true);
    expect(ok.details.change?.cents).toBe(500);
    expect(sim.process(total, { method: "efectivo", tenderedCents: 499 }).isApproved).toBe(false);
    expect(sim.process(total, { method: "efectivo", tenderedCents: 500 }).details.change?.cents).toBe(0);
  });

  it("tarjeta: 0000 se rechaza, otras se aprueban", () => {
    expect(sim.process(total, { method: "tarjeta", cardLast4: CardPayment.DECLINED_LAST4 }).isApproved).toBe(false);
    expect(sim.process(total, { method: "tarjeta", cardLast4: "4242" }).isApproved).toBe(true);
    expect(() => sim.process(total, { method: "tarjeta", cardLast4: "42" })).toThrow(ValidationError);
  });

  it("transferencia: exige referencia de 6 dígitos o más", () => {
    expect(sim.process(total, { method: "transferencia", reference: "12345" }).isApproved).toBe(false);
    expect(sim.process(total, { method: "transferencia", reference: "123456" }).isApproved).toBe(true);
    expect(sim.process(total, { method: "transferencia", reference: "12a456" }).isApproved).toBe(false);
  });
});

describe("Invoice", () => {
  const invoice = () =>
    new Invoice({
      id: 1, number: 123, saleId: 1, customerId: 1,
      subtotal: Money.of(100), discount: Money.ZERO, ivaBps: 1500, iva: Money.of(15), total: Money.of(115),
      paymentMethod: "efectivo", status: "pagada", voidReason: null, voidedAt: null, voidedBy: null,
      createdAt: new Date(),
    });

  it("se anula una sola vez y exige motivo", () => {
    const inv = invoice();
    expect(inv.displayNumber).toBe("001-001-000000123");
    expect(() => inv.void({ reason: "x", by: 1 })).toThrow(ValidationError);
    inv.void({ reason: "Error de cobro", by: 1 });
    expect(inv.isVoided()).toBe(true);
    expect(() => inv.void({ reason: "Otra vez", by: 1 })).toThrow(ConflictError);
  });
});

describe("Errores de dominio", () => {
  it("cargan status y code para la capa HTTP", () => {
    const e = new InsufficientStockError([{ supplyId: 1, name: "Mora", required: 5, available: 2 }]);
    expect(e).toBeInstanceOf(DomainError);
    expect(e).toBeInstanceOf(ConflictError);
    expect(e.status).toBe(409);
    expect(e.code).toBe("insufficient_stock");
    expect(e.name).toBe("InsufficientStockError");
  });
});

describe("Customer", () => {
  it("valida cédula o RUC", () => {
    expect(Customer.finalConsumer().isFinalConsumer()).toBe(true);
    expect(() => new Customer(null, "123", "X")).toThrow(ValidationError);
    expect(new Customer(null, "1712345678001", "Empresa").idNumber).toHaveLength(13);
  });
});

describe("LocalCalendar", () => {
  const ec = LocalCalendar.ecuador();
  it("el día de Ecuador empieza a las 05:00 UTC", () => {
    // 2026-12-12 03:00 UTC es todavía 11 de diciembre en Ecuador.
    const r = ec.dayRange(new Date("2026-12-12T03:00:00Z"));
    expect(r.from.toISOString()).toBe("2026-12-11T05:00:00.000Z");
    expect(r.to.toISOString()).toBe("2026-12-12T05:00:00.000Z");
    expect(ec.isoDate(ec.dayNumber(new Date("2026-12-12T03:00:00Z")))).toBe("2026-12-11");
  });

  it("borde: 05:00 UTC exacto ya es el día siguiente", () => {
    expect(ec.isoDate(ec.dayNumber(new Date("2026-12-12T05:00:00Z")))).toBe("2026-12-12");
  });
});
