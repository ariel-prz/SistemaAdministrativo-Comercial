import { describe, expect, it } from "vitest";
import {
  cashChange,
  computeTotals,
  formatInvoiceNumber,
  formatIvaPercent,
  formatUSD,
  lineTotal,
  MoneyError,
  parseToCents,
  splitIva,
} from "./money";

describe("splitIva", () => {
  it("desglosa $1.15 con 15 % en $1.00 + $0.15", () => {
    expect(splitIva(115, 1500)).toEqual({ subtotalCents: 100, ivaCents: 15 });
  });

  it("redondea half-up: $2.50 con 15 %", () => {
    // 250 * 10000 / 11500 = 217.39 -> 217
    expect(splitIva(250, 1500)).toEqual({ subtotalCents: 217, ivaCents: 33 });
  });

  it("subtotal + IVA siempre cuadra con el total", () => {
    for (const bps of [0, 1200, 1500, 1250, 10000]) {
      for (let total = 0; total <= 5000; total += 7) {
        const { subtotalCents, ivaCents } = splitIva(total, bps);
        expect(subtotalCents + ivaCents).toBe(total);
        expect(ivaCents).toBeGreaterThanOrEqual(0);
      }
    }
  });

  it("con IVA 0 todo es subtotal", () => {
    expect(splitIva(999, 0)).toEqual({ subtotalCents: 999, ivaCents: 0 });
  });

  it("total 0", () => {
    expect(splitIva(0, 1500)).toEqual({ subtotalCents: 0, ivaCents: 0 });
  });

  it("rechaza IVA fuera de rango o no entero", () => {
    expect(() => splitIva(100, -1)).toThrow(MoneyError);
    expect(() => splitIva(100, 10001)).toThrow(MoneyError);
    expect(() => splitIva(100, 15.5)).toThrow(MoneyError);
  });

  it("rechaza centavos no enteros o negativos", () => {
    expect(() => splitIva(1.5, 1500)).toThrow(MoneyError);
    expect(() => splitIva(-1, 1500)).toThrow(MoneyError);
  });
});

describe("computeTotals", () => {
  it("suma líneas y desglosa IVA", () => {
    const t = computeTotals(
      [
        { unitPriceCents: 250, qty: 2 },
        { unitPriceCents: 175, qty: 1 },
      ],
      1500,
    );
    expect(t.grossCents).toBe(675);
    expect(t.totalCents).toBe(675);
    expect(t.subtotalCents).toBe(587); // 675 / 1.15 = 586.96
    expect(t.ivaCents).toBe(88);
    expect(t.lines.map((l) => l.lineTotalCents)).toEqual([500, 175]);
  });

  it("aplica el descuento antes de desglosar el IVA", () => {
    const t = computeTotals([{ unitPriceCents: 1150, qty: 1 }], 1500, 115);
    expect(t.totalCents).toBe(1035);
    expect(t.subtotalCents).toBe(900);
    expect(t.ivaCents).toBe(135);
  });

  it("descuento igual al total deja todo en 0", () => {
    const t = computeTotals([{ unitPriceCents: 300, qty: 1 }], 1500, 300);
    expect(t).toMatchObject({ totalCents: 0, subtotalCents: 0, ivaCents: 0 });
  });

  it("rechaza carrito vacío, descuento excesivo y cantidades inválidas", () => {
    expect(() => computeTotals([], 1500)).toThrow(MoneyError);
    expect(() => computeTotals([{ unitPriceCents: 100, qty: 1 }], 1500, 101)).toThrow(MoneyError);
    expect(() => computeTotals([{ unitPriceCents: 100, qty: 0 }], 1500)).toThrow(MoneyError);
    expect(() => computeTotals([{ unitPriceCents: 100, qty: 1.5 }], 1500)).toThrow(MoneyError);
  });
});

describe("lineTotal y cashChange", () => {
  it("multiplica en enteros", () => {
    expect(lineTotal(333, 3)).toBe(999);
  });
  it("calcula el vuelto", () => {
    expect(cashChange(675, 1000)).toBe(325);
    expect(cashChange(675, 675)).toBe(0);
  });
  it("rechaza pago insuficiente", () => {
    expect(() => cashChange(675, 674)).toThrow(MoneyError);
  });
});

describe("parseToCents", () => {
  it.each([
    ["2", 200],
    ["2.5", 250],
    ["2,50", 250],
    ["0.05", 5],
    ["$ 1.234,56", 123456],
    ["1,234.56", 123456],
    ["1.234,00", 123400],
    ["1.234.567", 123456700],
    [",99", 99],
  ])("%s -> %i", (input, cents) => {
    expect(parseToCents(input)).toBe(cents);
  });

  it.each(["", "abc", "-1", "1.2.3,456", "1e3", "3,755", "3.755", "1.234", "2,505"])("rechaza %j", (input) => {
    expect(() => parseToCents(input)).toThrow(MoneyError);
  });
});

describe("formatos", () => {
  it("formatea dólares", () => {
    const s = formatUSD(123456);
    expect(s).toContain("$");
    expect(s.replace(/\s/g, "")).toMatch(/1\.?234,56/);
  });
  it("formatea porcentaje de IVA", () => {
    expect(formatIvaPercent(1500)).toBe("15 %");
    expect(formatIvaPercent(1250)).toBe("12,5 %");
  });
  it("formatea número de factura", () => {
    expect(formatInvoiceNumber(123)).toBe("001-001-000000123");
    expect(() => formatInvoiceNumber(0)).toThrow(MoneyError);
  });
});
