/**
 * Manipulación de montos y entradas maliciosas contra las rutas reales.
 * Regla de oro: el cliente manda qué y cuánto; el servidor decide el precio.
 */
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import * as s from "@/db/schema";
import { actAs, ctx, getWorld, req, setupWorld, teardownWorld } from "../harness";

vi.mock("server-only", () => ({}));
vi.mock("next/headers", async () => (await import("../harness")).nextHeadersMock);
vi.mock("@/server/container", async () => (await import("../harness")).containerMock);

const checkout = () => import("@/app/api/checkout/route");
const quote = () => import("@/app/api/checkout/quote/route");
const products = () => import("@/app/api/products/route");
const product = () => import("@/app/api/products/[id]/route");
const price = () => import("@/app/api/products/[id]/price/route");
const invoice = () => import("@/app/api/invoices/[id]/route");
const settings = () => import("@/app/api/settings/route");

const cash = { method: "efectivo", tenderedCents: 10_000 } as const;
const line = (qty = 1) => [{ productId: getWorld().ids.product, qty }];

async function sell(body: unknown) {
  const res = await (await checkout()).POST(req("POST", "/api/checkout", body), undefined);
  return { status: res.status, body: await res.json() };
}

beforeAll(setupWorld);
afterAll(teardownWorld);

describe("precios y totales", () => {
  it("ignora precio, subtotal, IVA y total enviados por el cliente", async () => {
    await actAs("cajero");
    const r = await sell({
      items: [{ productId: getWorld().ids.product, qty: 2, priceCents: 1, unitPriceCents: 1 }],
      totalCents: 1,
      subtotalCents: 1,
      ivaBps: 0,
      payment: cash,
    });
    expect(r.status).toBe(201);
    expect(r.body.totals.totalCents).toBe(300);
    const [inv] = await getWorld().db.select().from(s.invoices);
    expect(inv.totalCents).toBe(300);
    expect(inv.ivaBps).toBe(1500);
    expect(inv.subtotalCents + inv.ivaCents).toBe(300);
  });

  it("cajero no puede aplicar descuentos (venta ni cotización)", async () => {
    await actAs("cajero");
    const r = await sell({ items: line(), discountCents: 150, payment: cash });
    expect(r.status).toBe(403);
    expect(r.body.error.code).toBe("discount_forbidden");
    const q = await (await quote()).POST(req("POST", "/api/checkout/quote", { items: line(), discountCents: 1 }), undefined);
    expect(q.status).toBe(403);
  });

  it("admin sí puede descontar, pero nunca más que el total", async () => {
    await actAs("admin");
    expect((await sell({ items: line(), discountCents: 50, payment: cash })).status).toBe(201);
    expect((await sell({ items: line(), discountCents: 151, payment: cash })).status).toBe(400);
  });

  it.each([
    ["cantidad 0", () => ({ items: line(0) })],
    ["cantidad negativa", () => ({ items: line(-3) })],
    ["cantidad decimal", () => ({ items: line(1.5) })],
    ["cantidad como texto", () => ({ items: [{ productId: 1, qty: "2" }] })],
    ["más de 99 por línea", () => ({ items: line(100) })],
    ["carrito vacío", () => ({ items: [] })],
    ["descuento negativo", () => ({ items: line(), discountCents: -500 })],
    ["descuento decimal", () => ({ items: line(), discountCents: 0.5 })],
    ["efectivo absurdo", () => ({ items: line(), payment: { method: "efectivo", tenderedCents: 1e20 } })],
    ["efectivo negativo", () => ({ items: line(), payment: { method: "efectivo", tenderedCents: -1 } })],
    ["método inventado", () => ({ items: line(), payment: { method: "cripto" } })],
    ["tarjeta con letras", () => ({ items: line(), payment: { method: "tarjeta", cardLast4: "12ab" } })],
    ["cédula inválida", () => ({ items: line(), customer: { idNumber: "12345", name: "X" } })],
  ] as const)("rechaza con 400: %s", async (_name, patch) => {
    await actAs("admin");
    const r = await sell(Object.assign({ items: line(), payment: cash }, patch()));
    expect(r.status).toBe(400);
    expect(r.body.error.code).toBe("validation");
  });

  it("no vende productos desactivados", async () => {
    await actAs("cajero");
    const r = await sell({ items: [{ productId: getWorld().ids.hidden, qty: 1 }], payment: cash });
    expect(r.status).toBe(400);
  });

  it("efectivo insuficiente: pago rechazado y sin venta", async () => {
    await actAs("cajero");
    const before = (await getWorld().db.select().from(s.sales)).length;
    const r = await sell({ items: line(), payment: { method: "efectivo", tenderedCents: 1 } });
    expect(r.status).toBe(402);
    expect((await getWorld().db.select().from(s.sales)).length).toBe(before);
  });
});

describe("cambio de precio por el cajero", () => {
  const patchPrice = async (body: unknown) => {
    const id = getWorld().ids.product;
    const res = await (await price()).PATCH(req("PATCH", `/api/products/${id}/price`, body), ctx(id));
    return { status: res.status, body: await res.json() };
  };

  it("el cajero cambia el precio y la siguiente venta lo usa", async () => {
    await actAs("cajero");
    const r = await patchPrice({ priceCents: 333 });
    expect(r.status).toBe(200);
    expect(r.body.product.priceCents).toBe(333);
    const sale = await sell({ items: line(1), payment: cash });
    expect(sale.body.invoice.totalCents).toBe(333);
  });

  it("solo acepta el precio: cualquier otro campo da 400 y no cambia nada", async () => {
    await actAs("cajero");
    const before = (await (await product()).GET(req("GET", "/"), ctx(getWorld().ids.product))).json();
    const r = await patchPrice({ priceCents: 100, name: "Hackeado", active: false });
    expect(r.status).toBe(400);
    const after = await (await (await product()).GET(req("GET", "/"), ctx(getWorld().ids.product))).json();
    expect(after.product.name).toBe((await before).product.name);
    expect(after.product.priceCents).toBe(333);
  });

  it("precio negativo o con decimales: 400", async () => {
    await actAs("cajero");
    expect((await patchPrice({ priceCents: -1 })).status).toBe(400);
    expect((await patchPrice({ priceCents: 1.5 })).status).toBe(400);
  });
});

describe("inyección y entradas raras", () => {
  it("SQL en el nombre se guarda como texto y la base sigue intacta", async () => {
    await actAs("admin");
    const evil = `Mora'); DROP TABLE products;--`;
    const res = await (await products()).POST(
      req("POST", "/api/products", { categoryId: getWorld().ids.category, name: evil, priceCents: 100 }),
      undefined,
    );
    expect(res.status).toBe(201);
    expect((await res.json()).product.name).toBe(evil);
    const rows = await getWorld().db.select().from(s.products);
    expect(rows.some((r) => r.name === evil)).toBe(true);
  });

  it.each(["1 OR 1=1", "1;DROP TABLE invoices", "../1", "-1", "0", "1e3x", "9".repeat(30)])("id de ruta %j: 400", async (id) => {
    await actAs("admin");
    const res = await (await invoice()).GET(req("GET", `/api/invoices/${id}`), ctx(id));
    expect(res.status).toBe(400);
  });

  it("factura inexistente: 404 sin filtrar detalles internos", async () => {
    await actAs("admin");
    const res = await (await invoice()).GET(req("GET", "/api/invoices/424242"), ctx(424242));
    expect(res.status).toBe(404);
    expect(JSON.stringify(await res.json())).not.toMatch(/at \w+ \(|sqlite|drizzle|stack/i);
  });

  it.each(["javascript:alert(1)", "data:image/svg+xml,<svg onload=alert(1)>", "http://inseguro.com/a.png", "ftp://x/y.png"])(
    "imageUrl %s: 400",
    async (imageUrl) => {
      await actAs("admin");
      const res = await (await products()).POST(
        req("POST", "/api/products", { categoryId: getWorld().ids.category, name: "X", priceCents: 1, imageUrl }),
        undefined,
      );
      expect(res.status).toBe(400);
    },
  );

  it("JSON mal formado: 400 bad_json", async () => {
    await actAs("admin");
    const res = await (await products()).POST(req("POST", "/api/products", "{name:"), undefined);
    expect(res.status).toBe(400);
    expect((await res.json()).error.code).toBe("bad_json");
  });

  it("__proto__ en el cuerpo no contamina objetos", async () => {
    await actAs("cajero");
    const body = `{"items":[{"productId":${getWorld().ids.product},"qty":1}],"payment":{"method":"efectivo","tenderedCents":500},"__proto__":{"isAdmin":true,"discountCents":150}}`;
    const r = await sell(body);
    expect(r.status).toBe(201);
    expect(({} as Record<string, unknown>).isAdmin).toBeUndefined();
    expect(r.body.totals.discountCents).toBe(0);
  });

  it("IVA fuera de rango: 400", async () => {
    await actAs("admin");
    for (const ivaBps of [-1, 10_001, 15.5, "1500"]) {
      const res = await (await settings()).PUT(req("PUT", "/api/settings", { ivaBps }), undefined);
      expect(res.status).toBe(400);
    }
  });
});

describe("visibilidad del catálogo", () => {
  it("el público no ve productos desactivados ni en lista ni por id", async () => {
    await actAs("anon");
    const list = await (await (await products()).GET(req("GET", "/api/products"), undefined)).json();
    expect(list.products.map((p: { id: number }) => p.id)).not.toContain(getWorld().ids.hidden);
    const one = await (await product()).GET(req("GET", `/api/products/${getWorld().ids.hidden}`), ctx(getWorld().ids.hidden));
    expect(one.status).toBe(404);
  });

  it("el cajero tampoco; el admin sí", async () => {
    const id = getWorld().ids.hidden;
    await actAs("cajero");
    expect((await (await product()).GET(req("GET", `/api/products/${id}`), ctx(id))).status).toBe(404);
    await actAs("admin");
    expect((await (await product()).GET(req("GET", `/api/products/${id}`), ctx(id))).status).toBe(200);
  });
});
