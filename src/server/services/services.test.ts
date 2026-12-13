/**
 * Prueba de integración: servicios reales + repositorios Drizzle contra una base
 * libSQL temporal en disco (misma migración que producción). Sin mocks.
 */
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createClient, type Client } from "@libsql/client";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/libsql";
import { migrate } from "drizzle-orm/libsql/migrator";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import * as s from "@/db/schema";
import { CashRegisterClosedError, CashSessionAlreadyOpenError, ConflictError, InsufficientStockError, NoRewardAvailableError, PaymentRejectedError, ValidationError } from "@/domain";
import type { Container } from "../container";
import { DrizzleUnitOfWork, type UnitOfWork } from "../repositories";
import { SaleService } from "./SaleService";

let dir: string;
let client: Client;
let db: ReturnType<typeof drizzle<typeof s>>;
let app: Container;
const ids = { user: 0, cono: 0, copa: 0, mora: 0, cono_supply: 0 };

beforeAll(async () => {
  dir = mkdtempSync(join(tmpdir(), "rosinelda-test-"));
  const url = `file:${join(dir, "test.db")}`;
  process.env.TURSO_DATABASE_URL = url; // db/client.ts lo exige al importarse
  client = createClient({ url });
  db = drizzle(client, { schema: s });
  await migrate(db, { migrationsFolder: "drizzle" });

  const { buildContainer } = await import("../container");
  app = buildContainer(db);

  await db.insert(s.settings).values({ key: "iva_bps", value: "1500" });
  await db.insert(s.customers).values({ idNumber: "9999999999", name: "Consumidor final" });
  const [u] = await db.insert(s.users).values({ name: "C", email: "c@x", passwordHash: "x", role: "cajero" }).returning();
  const [cat] = await db.insert(s.categories).values({ name: "Conos", kind: "cono" }).returning();
  const [mora] = await db.insert(s.supplies).values({ name: "Helado de mora", unit: "g", stockQty: 1000, minQty: 100 }).returning();
  const [cono] = await db.insert(s.supplies).values({ name: "Cono", unit: "unidad", stockQty: 10, minQty: 2 }).returning();
  const p1 = await app.catalog.create({ categoryId: cat.id, name: "Cono simple", priceCents: 150 });
  const p2 = await app.catalog.create({ categoryId: cat.id, name: "Cono doble", priceCents: 250 });
  await app.catalog.setRecipe(p1.id, [{ supplyId: mora.id, qty: 100 }, { supplyId: cono.id, qty: 1 }]);
  await app.catalog.setRecipe(p2.id, [{ supplyId: mora.id, qty: 200 }, { supplyId: cono.id, qty: 1 }]);
  await app.cash.open({ userId: u.id });
  Object.assign(ids, { user: u.id, cono: p1.id, copa: p2.id, mora: mora.id, cono_supply: cono.id });
});

afterAll(() => {
  client?.close();
  rmSync(dir, { recursive: true, force: true });
});

const stock = async (id: number) =>
  (await db.select().from(s.supplies).where(eq(s.supplies.id, id)))[0].stockQty;

describe("SaleService.checkout", () => {
  it("venta en efectivo: factura, vuelto, stock y movimientos en una transacción", async () => {
    const r = await app.sales.checkout({
      userId: ids.user,
      items: [{ productId: ids.cono, qty: 2 }, { productId: ids.copa, qty: 1 }],
      payment: { method: "efectivo", tenderedCents: 1000 },
    });
    expect(r.totals.total.cents).toBe(550);
    expect(r.totals.subtotal.cents + r.totals.iva.cents).toBe(550);
    expect(r.payment.details.change?.cents).toBe(450);
    expect(r.invoice.number).toBe(1);
    expect(r.invoice.displayNumber).toBe("001-001-000000001");
    expect(await stock(ids.mora)).toBe(1000 - 400);
    expect(await stock(ids.cono_supply)).toBe(10 - 3);
    const moves = await db.select().from(s.stockMovements).where(eq(s.stockMovements.saleId, r.saleId));
    expect(moves.map((m) => m.qty).sort((a, b) => a - b)).toEqual([-400, -3]);
  });

  it("tarjeta 0000: guarda el intento rechazado y no crea venta ni toca stock", async () => {
    const before = await stock(ids.mora);
    const err = await app.sales
      .checkout({ userId: ids.user, items: [{ productId: ids.cono, qty: 1 }], payment: { method: "tarjeta", cardLast4: "0000" } })
      .catch((e) => e);
    expect(err).toBeInstanceOf(PaymentRejectedError);
    expect(err.status).toBe(402);
    const [attempt] = await db.select().from(s.paymentAttempts).where(eq(s.paymentAttempts.id, err.attemptId));
    expect(attempt.status).toBe("rechazado");
    expect(attempt.saleId).toBeNull();
    expect(await stock(ids.mora)).toBe(before);
    expect(await db.$count(s.sales)).toBe(1);
  });

  it("stock insuficiente: error 409 sin cobrar", async () => {
    const err = await app.sales
      .checkout({ userId: ids.user, items: [{ productId: ids.copa, qty: 4 }], payment: { method: "efectivo", tenderedCents: 5000 } })
      .catch((e) => e);
    expect(err).toBeInstanceOf(InsufficientStockError);
    expect(err.shortages[0].name).toBe("Helado de mora");
    expect(await db.$count(s.paymentAttempts)).toBe(2); // 1 aprobado + 1 rechazado de antes
  });

  it("si la guarda falla dentro de la transacción, se deshace todo (rollback)", async () => {
    // Simula una carrera: la lectura previa ve stock, pero otro cajero lo gastó antes de escribir.
    const real = new DrizzleUnitOfWork(db);
    const racy: UnitOfWork = {
      run: (work) =>
        real.run((tx) => {
          tx.supplies.decrement = async () => false;
          return work(tx);
        }),
    };
    const sales = new SaleService(app.repos, racy, app.payments);
    const salesBefore = await db.$count(s.sales);
    const itemsBefore = await db.$count(s.saleItems);
    const [counterBefore] = await db.select().from(s.counters);
    await expect(
      sales.checkout({ userId: ids.user, items: [{ productId: ids.cono, qty: 1 }], payment: { method: "transferencia", reference: "987654" } }),
    ).rejects.toBeInstanceOf(InsufficientStockError);
    expect(await db.$count(s.sales)).toBe(salesBefore);
    expect(await db.$count(s.saleItems)).toBe(itemsBefore);
    const [counterAfter] = await db.select().from(s.counters);
    expect(counterAfter).toEqual(counterBefore);
  });
});

describe("InvoiceService.void", () => {
  it("anula, devuelve el stock y no permite anular dos veces", async () => {
    const r = await app.sales.checkout({
      userId: ids.user,
      items: [{ productId: ids.cono, qty: 1 }],
      customer: { idNumber: "1712345678", name: "Ana" },
      payment: { method: "transferencia", reference: "123456" },
    });
    const mora = await stock(ids.mora);
    const voided = await app.invoices.void(r.invoice.id, "Cliente se arrepintió", ids.user);
    expect(voided.isVoided()).toBe(true);
    expect(await stock(ids.mora)).toBe(mora + 100);
    const [sale] = await db.select().from(s.sales).where(eq(s.sales.id, r.saleId));
    expect(sale.status).toBe("anulada");
    await expect(app.invoices.void(r.invoice.id, "Otra vez más", ids.user)).rejects.toBeInstanceOf(ConflictError);
    const detail = await app.invoices.getDetail(r.invoice.id);
    expect(detail.customer?.name).toBe("Ana");
    expect(detail.items).toHaveLength(1);
  });
});

describe("InventoryService", () => {
  it("ingreso suma y ajuste negativo no deja stock bajo 0", async () => {
    const before = await stock(ids.cono_supply);
    await app.inventory.registerEntry(ids.cono_supply, 5, ids.user, "Compra");
    expect(await stock(ids.cono_supply)).toBe(before + 5);
    await expect(app.inventory.adjust(ids.cono_supply, -(before + 6), ids.user, "Merma")).rejects.toBeInstanceOf(InsufficientStockError);
    expect(await stock(ids.cono_supply)).toBe(before + 5);
  });
});

describe("CatalogService.createCategory", () => {
  it("crea al final y no repite nombres", async () => {
    const before = await app.catalog.listCategories();
    const cat = await app.catalog.createCategory({ name: " Cafetería ", kind: "bebida" });
    expect(cat.name).toBe("Cafetería");
    expect(cat.sort).toBe(Math.max(0, ...before.map((c) => c.sort)) + 1);
    await expect(app.catalog.createCategory({ name: "cafetería", kind: "copa" })).rejects.toBeInstanceOf(ConflictError);
  });
});

describe("DashboardService", () => {
  it("resume solo ventas pagadas del día", async () => {
    const d = await app.dashboard.summary();
    expect(d.today.count).toBe(1); // la segunda venta fue anulada
    expect(d.today.totalCents).toBe(550);
    expect(d.last7Days).toHaveLength(7);
    expect(d.topProducts[0].name).toBe("Cono simple");
  });
});

describe("PromotionService", () => {
  it("el público ve solo activas y vigentes; valida que la vigencia no termine antes de empezar", async () => {
    const day = 86_400_000;
    const now = Date.now();
    const vigente = await app.promotions.create({ title: "Vigente", startsAt: new Date(now - day), endsAt: new Date(now + day) });
    await app.promotions.create({ title: "Vencida", startsAt: new Date(now - 3 * day), endsAt: new Date(now - day) });
    await app.promotions.create({ title: "Programada", startsAt: new Date(now + day) });
    await app.promotions.create({ title: "Pausada", active: false });
    await app.promotions.create({ title: "Sin fechas" });

    const titles = (await app.promotions.listCurrent()).map((p) => p.title).sort();
    expect(titles).toEqual(["Sin fechas", "Vigente"]);
    expect((await app.promotions.listAll()).length).toBe(5);

    await expect(
      app.promotions.create({ title: "Mal", startsAt: new Date(now), endsAt: new Date(now - day) }),
    ).rejects.toMatchObject({ status: 400 });
    // La combinación con lo guardado también se valida al editar.
    await expect(app.promotions.update(vigente.id, { endsAt: new Date(now - 2 * day) })).rejects.toMatchObject({ status: 400 });

    const paused = await app.promotions.update(vigente.id, { active: false });
    expect(paused.status(new Date())).toBe("pausada");
    await app.promotions.remove(vigente.id);
    await expect(app.promotions.get(vigente.id)).rejects.toMatchObject({ status: 404 });
  });
});

describe("ProductPageService (páginas públicas de producto)", () => {
  const BLOB = "https://x.public.blob.vercel-storage.com/productos";

  it("encuentra el producto por slug con su receta, sin empaques, y relacionados", async () => {
    const [vaso] = await db.insert(s.supplies).values({ name: "Vaso desechable", unit: "unidad", stockQty: 5 }).returning();
    await app.catalog.setRecipe(ids.cono, [
      { supplyId: ids.mora, qty: 100 },
      { supplyId: ids.cono_supply, qty: 1 },
      { supplyId: vaso.id, qty: 1 },
    ]);
    const page = await app.productPages.bySlug("cono-simple");
    expect(page?.product.id).toBe(ids.cono);
    expect(page?.categoryName).toBe("Conos");
    expect(page?.ingredients.map((i) => i.name)).toEqual(["Helado de mora", "Cono"]);
    expect(page?.related.map((r) => r.slug)).toContain("cono-doble");
    expect(page?.heroVideo).toBeNull();
  });

  it("slug desconocido o producto inactivo: null", async () => {
    expect(await app.productPages.bySlug("no-existe")).toBeNull();
    const cat = (await app.catalog.listCategories())[0];
    const p = await app.catalog.create({ categoryId: cat.id, name: "Cono oculto", priceCents: 100, active: false });
    expect(await app.productPages.bySlug("cono-oculto")).toBeNull();
    expect(p.active).toBe(false);
  });

  it("medios: se agregan en orden, el primer video es el principal y se quitan por producto", async () => {
    const foto = await app.catalog.addMedia(ids.copa, { kind: "imagen", url: `${BLOB}/a.webp`, alt: "Foto" });
    const video = await app.catalog.addMedia(ids.copa, { kind: "video", url: `${BLOB}/v.mp4`, posterUrl: `${BLOB}/p.webp` });
    expect(video.sort).toBe(foto.sort + 1);
    const page = await app.productPages.bySlug("cono-doble");
    expect(page?.media.map((m) => m.id)).toEqual([foto.id, video.id]);
    expect(page?.heroVideo?.id).toBe(video.id);
    // Un medio no se puede borrar desde otro producto.
    await expect(app.catalog.removeMedia(ids.cono, foto.id)).rejects.toThrow(/no existe/);
    await app.catalog.removeMedia(ids.copa, foto.id);
    expect((await app.catalog.listMedia(ids.copa)).map((m) => m.id)).toEqual([video.id]);
  });
});

describe("CashSessionService (apertura y cierre de caja)", () => {
  it("arqueo: fondo + efectivo − vueltos; tarjeta y transferencia aparte; anuladas fuera; cierre congelado", async () => {
    // Cierra el turno que abrió beforeAll, contando justo lo esperado.
    const prev = (await app.cash.current())!;
    const closedPrev = await app.cash.close({ userId: ids.user, countedCashCents: prev.summary.expectedCash.cents });
    expect(closedPrev.frozen?.differenceCents).toBe(0);
    expect(await app.cash.current()).toBeNull();

    // Sin caja abierta no se vende y no se registra ningún intento de pago.
    const attemptsBefore = (await db.select().from(s.paymentAttempts)).length;
    const closedErr = await app.sales
      .checkout({ userId: ids.user, items: [{ productId: ids.cono, qty: 1 }], payment: { method: "efectivo", tenderedCents: 500 } })
      .catch((e) => e);
    expect(closedErr).toBeInstanceOf(CashRegisterClosedError);
    expect(closedErr.status).toBe(409);
    expect((await db.select().from(s.paymentAttempts)).length).toBe(attemptsBefore);

    // Cerrar sin turno abierto: 409.
    await expect(app.cash.close({ userId: ids.user, countedCashCents: 0 })).rejects.toBeInstanceOf(CashRegisterClosedError);

    // Abre con $50 en vez de los $100 por defecto; no se puede abrir otra.
    const opened = await app.cash.open({ userId: ids.user, openingFloatCents: 5_000 });
    expect(opened.openingFloat.cents).toBe(5_000);
    await expect(app.cash.open({ userId: ids.user })).rejects.toBeInstanceOf(CashSessionAlreadyOpenError);

    const sell = (payment: Parameters<typeof app.sales.checkout>[0]["payment"]) =>
      app.sales.checkout({ userId: ids.user, items: [{ productId: ids.cono, qty: 1 }], payment });
    await sell({ method: "efectivo", tenderedCents: 1_000 }); // 1,50; vuelto 8,50
    await sell({ method: "efectivo", tenderedCents: 150 }); // exacto
    await sell({ method: "tarjeta", cardLast4: "4242" });
    await sell({ method: "transferencia", reference: "123456" });
    const voided = await sell({ method: "efectivo", tenderedCents: 200 });
    await app.invoices.void(voided.invoice.id, "Prueba de arqueo", ids.user);

    const live = (await app.cash.current())!;
    expect(live.session.id).toBe(opened.id);
    expect(live.summary.salesCount).toBe(4);
    expect(live.summary.cashTendered.cents).toBe(1_150);
    expect(live.summary.changeGiven.cents).toBe(850);
    expect(live.summary.cashNet.cents).toBe(300);
    expect(live.summary.card.cents).toBe(150);
    expect(live.summary.transfer.cents).toBe(150);
    expect(live.summary.expectedCash.cents).toBe(5_300);

    // Faltan 0,25 en el conteo.
    const closed = await app.cash.close({ userId: ids.user, countedCashCents: 5_275, note: "  Faltó una moneda  " });
    expect(closed.status).toBe("cerrada");
    expect(closed.note).toBe("Faltó una moneda");
    expect(closed.frozen).toMatchObject({ salesCount: 4, differenceCents: -25 });
    expect(closed.frozen?.expectedCash.cents).toBe(5_300);
    expect(closed.frozen?.counted.cents).toBe(5_275);

    // La base no deja editar ni borrar un turno cerrado.
    await expect(db.update(s.cashSessions).set({ countedCashCents: 5_300 }).where(eq(s.cashSessions.id, closed.id))).rejects.toThrow();
    await expect(db.delete(s.cashSessions).where(eq(s.cashSessions.id, closed.id))).rejects.toThrow();

    // Cada venta queda ligada a su turno y el historial trae ambos turnos.
    const linked = await db.select().from(s.sales).where(eq(s.sales.cashSessionId, closed.id));
    expect(linked).toHaveLength(5);
    const history = await app.cash.listRecent();
    expect(history.map((h) => h.id).slice(0, 2)).toEqual([closed.id, closedPrev.id]);
  });

  it("la base impide dos turnos abiertos a la vez (índice único parcial)", async () => {
    await app.cash.open({ userId: ids.user });
    await expect(
      db.insert(s.cashSessions).values({ openedBy: ids.user, openedAt: new Date(), openingFloatCents: 0 }),
    ).rejects.toThrow();
  });
});

describe("LedgerService (contabilidad: efectivo y banco)", () => {
  it("saldos, pagos desde el cajón, ventas al cierre, transferencias y correcciones", async () => {
    // Viene del test anterior una caja abierta con $100 y sin ventas; los cierres previos ya dejaron saldo.
    const b0 = (await app.ledger.overview()).balances;
    const bal = (efectivo: number, banco: number) => ({ efectivo: b0.efectivo + efectivo, banco: b0.banco + banco });
    await db.update(s.supplies).set({ stockQty: 100_000 }); // los tests anteriores agotaron insumos

    await app.ledger.record({ kind: "saldo_inicial", account: "efectivo", amountCents: 20_000, description: "Efectivo al iniciar el sistema", userId: ids.user });
    await app.ledger.record({ kind: "saldo_inicial", account: "banco", amountCents: 150_000, description: "Saldo en Banco Pichincha", userId: ids.user });

    await app.sales.checkout({ userId: ids.user, items: [{ productId: ids.cono, qty: 2 }], payment: { method: "efectivo", tenderedCents: 500 } }); // 3,00
    await app.sales.checkout({ userId: ids.user, items: [{ productId: ids.copa, qty: 1 }], payment: { method: "tarjeta", cardLast4: "4242" } }); // 2,50

    // Pago al proveedor con plata del cajón: baja lo que debería haber.
    await app.ledger.record({ kind: "pago_proveedor", account: "efectivo", amountCents: 1_200, description: "Hielo", fromDrawer: true, userId: ids.user });
    const live = (await app.cash.current())!;
    expect(live.summary.drawerMovementsCents).toBe(-1_200);
    expect(live.summary.expectedCash.cents).toBe(10_000 + 300 - 1_200);

    // Una salida mayor a lo que hay en el cajón se rechaza y no deja rastro.
    const before = (await app.ledger.overview()).entries.length;
    await expect(
      app.ledger.record({ kind: "pago_proveedor", account: "efectivo", amountCents: 50_000, description: "Demasiado", fromDrawer: true, userId: ids.user }),
    ).rejects.toBeInstanceOf(ValidationError);
    expect((await app.ledger.overview()).entries.length).toBe(before);
    // Banco no pasa por el cajón.
    await expect(
      app.ledger.record({ kind: "impuesto", account: "banco", amountCents: 100, description: "IVA", fromDrawer: true, userId: ids.user }),
    ).rejects.toBeInstanceOf(ValidationError);

    // Cierre con faltante de 0,50: entran ventas (efectivo y banco) y la diferencia.
    const closed = await app.cash.close({ userId: ids.user, countedCashCents: 9_050 });
    expect(closed.frozen?.drawerMovementsCents).toBe(-1_200);
    expect(closed.frozen?.differenceCents).toBe(-50);
    const afterClose = await app.ledger.overview();
    const fromClose = afterClose.entries.filter((e) => e.props.cashSessionId === closed.id && ["ventas", "diferencia_caja"].includes(e.props.kind));
    expect(fromClose.map((e) => [e.props.account, e.props.kind, e.props.amountCents]).sort()).toEqual(
      [["banco", "ventas", 250], ["efectivo", "diferencia_caja", -50], ["efectivo", "ventas", 300]].sort(),
    );
    expect(afterClose.balances).toEqual(bal(20_000 - 1_200 + 300 - 50, 150_000 + 250));

    // Impuesto desde el banco y depósito del efectivo al banco.
    await app.ledger.record({ kind: "impuesto", account: "banco", amountCents: 3_000, description: "IVA de noviembre", date: "2026-12-01", userId: ids.user });
    const [outId] = await app.ledger.record({ kind: "transferencia", from: "efectivo", amountCents: 5_000, description: "Depósito", userId: ids.user });
    let o = await app.ledger.overview();
    expect(o.balances).toEqual(bal(19_050 - 5_000, 150_250 - 3_000 + 5_000));
    expect(o.entries.find((e) => e.props.kind === "impuesto")!.props.occurredAt.toISOString()).toBe("2026-12-01T17:00:00.000Z");

    // Corregir la transferencia revierte sus dos filas; no se corrige dos veces ni se corrigen ventas.
    const corr = await app.ledger.reverse(outId, "Depósito duplicado", ids.user);
    expect(corr).toHaveLength(2);
    o = await app.ledger.overview();
    expect(o.balances).toEqual(bal(19_050, 147_250));
    await expect(app.ledger.reverse(outId, "Otra vez", ids.user)).rejects.toBeInstanceOf(ConflictError);
    const sale = o.entries.find((e) => e.props.kind === "ventas")!;
    await expect(app.ledger.reverse(sale.id, "No se puede", ids.user)).rejects.toBeInstanceOf(ValidationError);
    await expect(app.ledger.reverse(corr[0], "Corregir corrección", ids.user)).rejects.toBeInstanceOf(ValidationError);

    // Fechas futuras no; el libro no se edita ni se borra.
    await expect(
      app.ledger.record({ kind: "ingreso_adicional", account: "banco", amountCents: 100, description: "Futuro", date: "2099-01-01", userId: ids.user }),
    ).rejects.toBeInstanceOf(ValidationError);
    await expect(db.update(s.ledgerEntries).set({ amountCents: 1 }).where(eq(s.ledgerEntries.id, outId))).rejects.toThrow();
    await expect(db.delete(s.ledgerEntries).where(eq(s.ledgerEntries.id, outId))).rejects.toThrow();

    // Totales del período por tipo.
    const pagos = o.totals.find((t) => t.kind === "pago_proveedor" && t.account === "efectivo");
    expect(pagos?.cents).toBe(-1_200);
  });
});

describe("KitchenService (pantalla de cocina)", () => {
  beforeAll(async () => {
    // Las pruebas de contabilidad cierran la caja; sin caja abierta no hay checkout.
    if (!(await app.cash.current())) await app.cash.open({ userId: ids.user });
  });

  it("la venta pagada llega como recibido y avanza solo hacia adelante", async () => {
    const r = await app.sales.checkout({
      userId: ids.user,
      items: [{ productId: ids.cono, qty: 2 }],
      payment: { method: "tarjeta", cardLast4: "4242" },
    });
    const find = async () => (await app.kitchen.today()).find((o) => o.saleId === r.saleId);
    const order = await find();
    expect(order?.status).toBe("recibido");
    expect(order?.props.items).toEqual([{ name: "Cono simple", qty: 2 }]);
    expect(order?.props.customerName).toBeNull();

    expect(await app.kitchen.advance({ saleId: r.saleId, from: "recibido", userId: ids.user })).toBe("en_preparacion");
    // Otra pantalla todavía veía "recibido": conflicto, no salta pasos.
    await expect(app.kitchen.advance({ saleId: r.saleId, from: "recibido", userId: ids.user })).rejects.toMatchObject({
      status: 409,
      code: "estado_cocina_cambio",
      current: "en_preparacion",
    });
    expect(await app.kitchen.advance({ saleId: r.saleId, from: "en_preparacion", userId: ids.user })).toBe("despachado");
    await expect(app.kitchen.advance({ saleId: r.saleId, from: "despachado", userId: ids.user })).rejects.toBeInstanceOf(ConflictError);

    const done = await find();
    expect(done?.status).toBe("despachado");
    expect(done?.props.startedAt).toBeInstanceOf(Date);
    expect(done?.props.dispatchedAt).toBeInstanceOf(Date);
  });

  it("una venta anulada sale de cocina y no se puede avanzar", async () => {
    const r = await app.sales.checkout({
      userId: ids.user,
      items: [{ productId: ids.cono, qty: 1 }],
      payment: { method: "efectivo", tenderedCents: 200 },
    });
    await app.invoices.void(r.invoice.id, "Pedido equivocado", ids.user);
    expect((await app.kitchen.today()).some((o) => o.saleId === r.saleId)).toBe(false);
    await expect(app.kitchen.advance({ saleId: r.saleId, from: "recibido", userId: ids.user })).rejects.toMatchObject({ status: 404 });
    await expect(app.kitchen.advance({ saleId: 999_999, from: "recibido", userId: ids.user })).rejects.toMatchObject({ status: 404 });
  });
  it("turno del día y seguimiento público por código del QR", async () => {
    const a = await app.sales.checkout({ userId: ids.user, items: [{ productId: ids.cono, qty: 1 }], payment: { method: "efectivo", tenderedCents: 500 } });
    const b = await app.sales.checkout({ userId: ids.user, items: [{ productId: ids.cono, qty: 1 }], payment: { method: "efectivo", tenderedCents: 500 } });
    const ta = await app.kitchen.ticket(a.saleId);
    const tb = await app.kitchen.ticket(b.saleId);
    expect(tb.turn).toBe(ta.turn + 1);
    // Mismo pedido, mismo código (se puede reimprimir); el código no contiene el id.
    expect((await app.kitchen.ticket(a.saleId)).code).toBe(ta.code);
    expect(ta.code).not.toContain(String(a.saleId));
    expect((await app.kitchen.today()).find((o) => o.saleId === b.saleId)?.props.turn).toBe(tb.turn);

    const seen = await app.kitchen.track(tb.code);
    expect(seen).toMatchObject({ turn: tb.turn, status: "recibido", items: [{ name: "Cono simple", qty: 1 }] });
    await app.kitchen.advance({ saleId: b.saleId, from: "recibido", userId: ids.user });
    expect((await app.kitchen.track(tb.code)).status).toBe("en_preparacion");

    // Anulada: el turno se conserva, el estado pasa a null.
    await app.invoices.void(a.invoice.id, "Cliente se arrepintió", ids.user);
    expect(await app.kitchen.track(ta.code)).toMatchObject({ turn: ta.turn, status: null });

    // Código alterado o inventado: 404.
    const flipped = tb.code.slice(0, -2) + (tb.code.endsWith("AA") ? "BB" : "AA");
    await expect(app.kitchen.track(flipped)).rejects.toMatchObject({ status: 404 });
    await expect(app.kitchen.track("1")).rejects.toMatchObject({ status: 404 });
  });
});

describe("LoyaltyService (programa de puntos)", () => {
  const CLIENTE = "1700000001"; // cédula ficticia de prueba
  const buy = (customer?: { idNumber: string; name: string }) =>
    app.sales.checkout({
      userId: ids.user,
      items: [{ productId: ids.copa, qty: 1 }], // USD 2,50
      payment: { method: "efectivo", tenderedCents: 250 },
      ...(customer ? { customer } : {}),
    });

  it("solo cuentan facturas con cédula/RUC; al llegar a la meta hay un helado gratis", async () => {
    await db.update(s.supplies).set({ stockQty: 100_000 });
    await expect(app.loyalty.setThreshold(50)).rejects.toBeInstanceOf(ValidationError);
    await app.loyalty.setThreshold(500);

    expect(await app.loyalty.lookup(CLIENTE)).toBeNull();
    await buy(); // Consumidor final: no suma a nadie
    expect(await app.loyalty.lookup("9999999999")).toBeNull();

    await buy({ idNumber: CLIENTE, name: "Cliente Prueba" });
    let acc = (await app.loyalty.lookup(CLIENTE))!.toJSON();
    expect(acc).toMatchObject({ spentCents: 250, invoiceCount: 1, earned: 0, available: 0, remainingCents: 250 });

    await buy({ idNumber: CLIENTE, name: "Cliente Prueba" });
    acc = (await app.loyalty.lookup(CLIENTE))!.toJSON();
    expect(acc).toMatchObject({ spentCents: 500, invoiceCount: 2, earned: 1, available: 1, remainingCents: 500 });

    const { accounts } = await app.loyalty.overview();
    expect(accounts.map((a) => a.props.idNumber)).toContain(CLIENTE);
    expect(accounts.map((a) => a.props.idNumber)).not.toContain("9999999999");
  });

  it("canjear descuenta el helado y no deja canjear dos veces", async () => {
    const acc = (await app.loyalty.lookup(CLIENTE))!;
    const after = await app.loyalty.redeem({ customerId: acc.props.customerId, userId: ids.user, note: "Copa en el local" });
    expect(after.toJSON()).toMatchObject({ earned: 1, redeemed: 1, available: 0 });
    await expect(app.loyalty.redeem({ customerId: acc.props.customerId, userId: ids.user })).rejects.toBeInstanceOf(NoRewardAvailableError);
    const { redemptions } = await app.loyalty.overview();
    expect(redemptions[0]).toMatchObject({ customerIdNumber: CLIENTE, thresholdCents: 500, note: "Copa en el local" });
  });

  it("una factura anulada deja de contar y lo disponible nunca es negativo", async () => {
    const r = await buy({ idNumber: CLIENTE, name: "Cliente Prueba" });
    expect((await app.loyalty.lookup(CLIENTE))!.toJSON().spentCents).toBe(750);
    await app.invoices.void(r.invoice.id, "Prueba de puntos", ids.user);
    await app.invoices.void((await db.select().from(s.invoices).where(eq(s.invoices.status, "pagada"))).at(-1)!.id, "Prueba de puntos", ids.user);
    const acc = (await app.loyalty.lookup(CLIENTE))!.toJSON();
    expect(acc).toMatchObject({ spentCents: 250, earned: 0, redeemed: 1, available: 0 });
  });

  it("cliente que no existe: 404 al canjear", async () => {
    await expect(app.loyalty.redeem({ customerId: 999_999, userId: ids.user })).rejects.toMatchObject({ status: 404 });
  });
});
