/**
 * Auditoría de punta a punta: rutas reales -> servicios -> UnitOfWork -> triggers.
 * Cada regla tiene un caso que pasa y uno que se rechaza.
 */
import { gt, sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import * as s from "@/db/schema";
import { actAs, ctx, getWorld, req, setupWorld, teardownWorld } from "../harness";

vi.mock("server-only", () => ({}));
vi.mock("next/headers", async () => (await import("../harness")).nextHeadersMock);
vi.mock("@/server/container", async () => (await import("../harness")).containerMock);

const IP = { "x-forwarded-for": "190.95.1.2, 10.0.0.1" };

async function lastAuditId() {
  const [row] = await getWorld().db.select({ id: sql<number>`coalesce(max(id), 0)` }).from(s.auditLog);
  return row.id;
}

async function auditSince(id: number) {
  return getWorld().db.select().from(s.auditLog).where(gt(s.auditLog.id, id)).orderBy(s.auditLog.id);
}

async function checkout() {
  const { POST } = await import("@/app/api/checkout/route");
  const res = await POST(
    req("POST", "/api/checkout", { items: [{ productId: getWorld().ids.product, qty: 1 }], payment: { method: "efectivo", tenderedCents: 500 } }, IP),
    undefined,
  );
  expect(res.status).toBe(201);
  return (await res.json()) as { invoice: { id: number }; saleId: number };
}

beforeAll(setupWorld);
afterAll(teardownWorld);

describe("captura con usuario e IP", () => {
  it("cambio de precio por un cajero: quién, desde dónde, antes y después", async () => {
    const before = await lastAuditId();
    await actAs("cajero");
    const { PATCH } = await import("@/app/api/products/[id]/price/route");
    const res = await PATCH(req("PATCH", "/api/products/x/price", { priceCents: 180 }, IP), ctx(getWorld().ids.product));
    expect(res.status).toBe(200);

    const rows = await auditSince(before);
    expect(rows).toHaveLength(1);
    const [row] = rows;
    expect(row).toMatchObject({
      entity: "products",
      recordId: String(getWorld().ids.product),
      op: "UPDATE",
      userId: getWorld().users.cajero.id,
      userName: "Carlos Cajero",
      role: "cajero",
      ip: "190.95.1.2",
      origin: "api",
    });
    expect(JSON.parse(row.oldValue!).price_cents).toBe(150);
    expect(JSON.parse(row.newValue!).price_cents).toBe(180);
    expect(row.at).toMatch(/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/);
  });

  it("una venta deja sus filas con el mismo usuario y la misma transacción", async () => {
    const before = await lastAuditId();
    await actAs("cajero");
    const { saleId } = await checkout();
    const rows = await auditSince(before);
    const entities = rows.map((r) => r.entity);
    expect(entities).toEqual(expect.arrayContaining(["sales", "invoices", "supplies"]));
    expect(rows.find((r) => r.entity === "sales")!.recordId).toBe(String(saleId));
    expect(new Set(rows.map((r) => r.txId)).size).toBe(1);
    expect(rows.every((r) => r.userId === getWorld().users.cajero.id && r.origin === "api")).toBe(true);
  });

  it("la anulación guarda el motivo en cada fila", async () => {
    await actAs("cajero");
    const { invoice } = await checkout();
    const before = await lastAuditId();
    await actAs("admin");
    const { POST } = await import("@/app/api/invoices/[id]/void/route");
    const res = await POST(req("POST", "/api/invoices/x/void", { reason: "Cliente devolvió la copa" }, IP), ctx(invoice.id));
    expect(res.status).toBe(200);
    const rows = await auditSince(before);
    expect(rows.map((r) => r.entity)).toEqual(expect.arrayContaining(["invoices", "sales"]));
    expect(rows.every((r) => r.reason === "Cliente devolvió la copa" && r.role === "admin")).toBe(true);
  });

  it("una operación rechazada no deja rastro (rollback)", async () => {
    await actAs("cajero");
    const { invoice } = await checkout();
    await actAs("admin");
    const { POST } = await import("@/app/api/invoices/[id]/void/route");
    expect((await POST(req("POST", "/x", { reason: "Primera anulación" }), ctx(invoice.id))).status).toBe(200);
    const before = await lastAuditId();
    const again = await POST(req("POST", "/x", { reason: "Segunda anulación" }), ctx(invoice.id));
    expect(again.status).toBe(409);
    expect(await auditSince(before)).toHaveLength(0);
  });

  it("el contexto no queda guardado después de la petición", async () => {
    const rows = await getWorld().db.select().from(s.auditContext);
    expect(rows).toHaveLength(0);
  });

  it("las rutas que escriben no dejan filas sin_contexto", async () => {
    const before = await lastAuditId();
    await actAs("admin");
    const w = getWorld();
    const settings = await import("@/app/api/settings/route");
    const business = await import("@/app/api/settings/business/route");
    const categories = await import("@/app/api/categories/route");
    const products = await import("@/app/api/products/route");
    const product = await import("@/app/api/products/[id]/route");
    const supplies = await import("@/app/api/supplies/route");
    const supply = await import("@/app/api/supplies/[id]/route");
    const entries = await import("@/app/api/supplies/[id]/entries/route");
    const adjust = await import("@/app/api/supplies/[id]/adjust/route");
    const recipe = await import("@/app/api/products/[id]/recipe/route");
    const statuses = [
      (await settings.PUT(req("PUT", "/x", { ivaBps: 1200 }), undefined)).status,
      (await settings.PUT(req("PUT", "/x", { ivaBps: 1500 }), undefined)).status,
      (await business.PUT(req("PUT", "/x", { name: "La Rosinelda", tagline: "Helados", address: "Ibarra, Ecuador", ruc: "1099999999001" }), undefined)).status,
      (await categories.POST(req("POST", "/x", { name: "Copas de prueba", kind: "copa" }), undefined)).status,
      (await products.POST(req("POST", "/x", { categoryId: w.ids.category, name: "Copa auditada", priceCents: 300 }), undefined)).status,
      (await product.PATCH(req("PATCH", "/x", { name: "Cono simple clásico", active: true }), ctx(w.ids.product))).status,
      (await supplies.POST(req("POST", "/x", { name: "Insumo auditado", unit: "g", stockQty: 50 }), undefined)).status,
      (await supply.PATCH(req("PATCH", "/x", { minQty: 150 }), ctx(w.ids.supply))).status,
      (await entries.POST(req("POST", "/x", { qty: 10 }), ctx(w.ids.supply))).status,
      (await adjust.POST(req("POST", "/x", { delta: -5, note: "Merma por derretido" }), ctx(w.ids.supply))).status,
      (await recipe.PUT(req("PUT", "/x", { items: [{ supplyId: w.ids.supply, qty: 100 }] }), ctx(w.ids.product))).status,
    ];
    expect(statuses.every((st) => st >= 200 && st < 300)).toBe(true);
    const rows = await auditSince(before);
    expect(rows.length).toBeGreaterThan(10);
    expect(rows.filter((r) => r.origin !== "api")).toEqual([]);
    expect(rows.find((r) => r.entity === "supplies" && r.reason === "Merma por derretido")).toBeTruthy();
    expect(rows.find((r) => r.entity === "settings" && r.recordId === "iva_bps")).toBeTruthy();
  });

  it("una escritura fuera de UnitOfWork se guarda como sin_contexto (modo tolerante)", async () => {
    const before = await lastAuditId();
    await getWorld().db.update(s.products).set({ priceCents: 199 }).where(sql`id = ${getWorld().ids.product}`);
    const [row] = await auditSince(before);
    expect(row).toMatchObject({ entity: "products", origin: "sin_contexto", userId: null });
  });

  it("un contexto viejo (más de 10 s) se ignora", async () => {
    const { client, ids } = getWorld();
    await client.execute(
      "INSERT INTO audit_context (id, user_id, origin, tx_id, set_at) VALUES (1, 999, 'api', 'viejo', CAST((julianday('now') - 2440587.5) * 86400000 AS INTEGER) - 60000)",
    );
    const before = await lastAuditId();
    await client.execute({ sql: "UPDATE products SET price_cents = 205 WHERE id = ?", args: [ids.product] });
    await client.execute("DELETE FROM audit_context");
    const [row] = await auditSince(before);
    expect(row).toMatchObject({ origin: "sin_contexto", userId: null });
  });

  it("el hash de la contraseña nunca entra al rastro", async () => {
    const before = await lastAuditId();
    await getWorld().client.execute({ sql: "UPDATE users SET password_hash = 'nuevo-hash' WHERE id = ?", args: [getWorld().users.cajero.id] });
    const [row] = await auditSince(before);
    expect(row.oldValue).not.toContain("hash");
    expect(JSON.parse(row.newValue!)).toMatchObject({ password_changed: true });
    expect(row.newValue).not.toContain("nuevo-hash");
  });

  it("guardar el mismo valor no genera ruido", async () => {
    await actAs("admin");
    const { PUT } = await import("@/app/api/settings/route");
    await PUT(req("PUT", "/x", { ivaBps: 1500 }), undefined);
    const before = await lastAuditId();
    await PUT(req("PUT", "/x", { ivaBps: 1500 }), undefined);
    expect(await auditSince(before)).toHaveLength(0);
  });
});

describe("la auditoría es de solo inserción", () => {
  it("UPDATE se rechaza", async () => {
    await expect(getWorld().client.execute("UPDATE audit_log SET user_name = 'otro'")).rejects.toThrow(/audit_readonly/);
  });

  it("DELETE se rechaza", async () => {
    await expect(getWorld().client.execute("DELETE FROM audit_log")).rejects.toThrow(/audit_readonly/);
  });

  it("REPLACE sobre un id existente se rechaza", async () => {
    await expect(
      getWorld().client.execute("INSERT OR REPLACE INTO audit_log (id, entity, record_id, op, origin) VALUES (1, 'x', '1', 'INSERT', 'consola')"),
    ).rejects.toThrow(/audit_readonly/);
  });

  it("STRICT rechaza un tipo equivocado", async () => {
    await expect(
      getWorld().client.execute("INSERT INTO audit_log (entity, record_id, op, origin, user_id) VALUES ('x', '1', 'INSERT', 'consola', 'no-es-numero')"),
    ).rejects.toThrow(/cannot store|datatype/i);
  });

  it("una operación fuera de la lista se rechaza", async () => {
    await expect(
      getWorld().client.execute("INSERT INTO audit_log (entity, record_id, op, origin) VALUES ('x', '1', 'TRUNCATE', 'consola')"),
    ).rejects.toThrow(/CHECK/i);
  });
});

describe("reportes", () => {
  it("historial de un registro y anulaciones con motivo", async () => {
    await actAs("admin");
    const { GET } = await import("@/app/api/audit/route");
    const history = await (await GET(req("GET", `/api/audit?entity=products&recordId=${getWorld().ids.product}`), undefined)).json();
    expect(history.entries.length).toBeGreaterThan(1);
    expect(history.entries.every((e: { entity: string }) => e.entity === "products")).toBe(true);
    expect(history.entries[0].id).toBeGreaterThan(history.entries.at(-1).id); // más reciente primero

    const voids = await (await GET(req("GET", "/api/audit?entity=invoices&withReason=1"), undefined)).json();
    expect(voids.entries.length).toBeGreaterThan(0);
    expect(voids.entries.every((e: { reason: string | null }) => e.reason)).toBe(true);
  });

  it("actividad de un usuario y paginación", async () => {
    await actAs("admin");
    const { GET } = await import("@/app/api/audit/route");
    const uid = getWorld().users.cajero.id;
    const page1 = await (await GET(req("GET", `/api/audit?userId=${uid}&limit=2`), undefined)).json();
    expect(page1.entries).toHaveLength(2);
    expect(page1.nextBeforeId).toBe(page1.entries[1].id);
    const page2 = await (await GET(req("GET", `/api/audit?userId=${uid}&limit=2&beforeId=${page1.nextBeforeId}`), undefined)).json();
    expect(page2.entries[0].id).toBeLessThan(page1.nextBeforeId);
  });

  it("filtro inválido: 400", async () => {
    await actAs("admin");
    const { GET } = await import("@/app/api/audit/route");
    const res = await GET(req("GET", "/api/audit?entity=DROP%20TABLE"), undefined);
    expect(res.status).toBe(400);
    expect((await res.json()).error.code).toBe("validation");
  });

  it("cuadre de ventas contra pagos: vacío cuando todo cuadra", async () => {
    await actAs("admin");
    const { GET } = await import("@/app/api/audit/reconciliation/route");
    expect((await (await GET(req("GET", "/api/audit/reconciliation"), undefined)).json()).gaps).toEqual([]);
  });
});
