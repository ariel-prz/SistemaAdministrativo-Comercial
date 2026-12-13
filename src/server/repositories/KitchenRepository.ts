import { and, asc, count, eq, gte, inArray, lt, lte } from "drizzle-orm";
import { customers, kitchenOrders, saleItems, sales } from "@/db/schema";
import { FINAL_CONSUMER_ID, KitchenOrder, type DayRange, type KitchenItem, type KitchenStatus, type OrderTracking } from "@/domain";
import { DrizzleRepository } from "./DrizzleRepository";

export type KitchenChange = { saleId: number; from: KitchenStatus; to: KitchenStatus; userId: number; at: Date };

export interface KitchenRepository {
  /** Pedidos pagados (no anulados) del rango, del más antiguo al más nuevo. */
  listForRange(range: DayRange): Promise<KitchenOrder[]>;
  /** Estado en cocina de una venta pagada; null si no existe o está anulada. */
  findStatus(saleId: number): Promise<KitchenStatus | null>;
  /** Cambia el estado solo si sigue en `from` (dos pantallas a la vez). Devuelve si cambió. */
  setStatus(change: KitchenChange): Promise<boolean>;
  /** Turno del día de una venta (cuenta todas las ventas del día hasta ella). null si no existe. */
  turnOf(saleId: number, dayOf: (paidAt: Date) => DayRange): Promise<number | null>;
  /** Vista pública para el QR. null si la venta no existe. */
  findTracking(saleId: number, dayOf: (paidAt: Date) => DayRange): Promise<OrderTracking | null>;
}

export class DrizzleKitchenRepository extends DrizzleRepository implements KitchenRepository {
  async listForRange(range: DayRange) {
    const rows = await this.db
      .select({
        saleId: sales.id,
        paidAt: sales.createdAt,
        customerName: customers.name,
        customerIdNumber: customers.idNumber,
        status: kitchenOrders.status,
        startedAt: kitchenOrders.startedAt,
        dispatchedAt: kitchenOrders.dispatchedAt,
      })
      .from(sales)
      .leftJoin(kitchenOrders, eq(kitchenOrders.saleId, sales.id))
      .leftJoin(customers, eq(customers.id, sales.customerId))
      .where(and(eq(sales.status, "pagada"), gte(sales.createdAt, range.from), lt(sales.createdAt, range.to)))
      .orderBy(asc(sales.createdAt));
    if (rows.length === 0) return [];

    const bySale = await this.itemsBySale(rows.map((r) => r.saleId));
    // Turnos: posición de cada venta entre TODAS las del día (anuladas también, así no se renumeran).
    const dayIds = await this.db
      .select({ id: sales.id })
      .from(sales)
      .where(and(gte(sales.createdAt, range.from), lt(sales.createdAt, range.to)))
      .orderBy(asc(sales.id));
    const turns = new Map(dayIds.map((r, i) => [r.id, i + 1]));

    return rows.map(
      (r) =>
        new KitchenOrder({
          saleId: r.saleId,
          turn: turns.get(r.saleId) ?? 0,
          // Sin fila en kitchen_orders = recién pagado.
          status: r.status ?? "recibido",
          paidAt: r.paidAt,
          // Consumidor final no aporta nada en cocina.
          customerName: r.customerIdNumber === FINAL_CONSUMER_ID ? null : (r.customerName ?? null),
          items: bySale.get(r.saleId) ?? [],
          startedAt: r.startedAt ?? null,
          dispatchedAt: r.dispatchedAt ?? null,
        }),
    );
  }

  async findStatus(saleId: number) {
    const [row] = await this.db
      .select({ saleStatus: sales.status, status: kitchenOrders.status })
      .from(sales)
      .leftJoin(kitchenOrders, eq(kitchenOrders.saleId, sales.id))
      .where(eq(sales.id, saleId));
    if (!row || row.saleStatus !== "pagada") return null;
    return row.status ?? "recibido";
  }

  async setStatus({ saleId, from, to, userId, at }: KitchenChange) {
    const times = {
      ...(to === "en_preparacion" ? { startedAt: at } : {}),
      ...(to === "despachado" ? { dispatchedAt: at } : {}),
    };
    if (from === "recibido") {
      // Primer avance: la fila no existe todavía. Si otra pantalla ganó, no inserta nada.
      const res = await this.db
        .insert(kitchenOrders)
        .values({ saleId, status: to, updatedBy: userId, updatedAt: at, ...times })
        .onConflictDoNothing();
      return res.rowsAffected > 0;
    }
    const res = await this.db
      .update(kitchenOrders)
      .set({ status: to, updatedBy: userId, updatedAt: at, ...times })
      .where(and(eq(kitchenOrders.saleId, saleId), eq(kitchenOrders.status, from)));
    return res.rowsAffected > 0;
  }

  async turnOf(saleId: number, dayOf: (paidAt: Date) => DayRange) {
    const [sale] = await this.db.select({ createdAt: sales.createdAt }).from(sales).where(eq(sales.id, saleId));
    if (!sale) return null;
    const range = dayOf(sale.createdAt);
    const [row] = await this.db
      .select({ n: count() })
      .from(sales)
      .where(and(gte(sales.createdAt, range.from), lt(sales.createdAt, range.to), lte(sales.id, saleId)));
    return row.n;
  }

  async findTracking(saleId: number, dayOf: (paidAt: Date) => DayRange) {
    const [row] = await this.db
      .select({
        saleStatus: sales.status,
        paidAt: sales.createdAt,
        status: kitchenOrders.status,
        startedAt: kitchenOrders.startedAt,
        dispatchedAt: kitchenOrders.dispatchedAt,
      })
      .from(sales)
      .leftJoin(kitchenOrders, eq(kitchenOrders.saleId, sales.id))
      .where(eq(sales.id, saleId));
    if (!row) return null;
    const [turn, items] = await Promise.all([this.turnOf(saleId, dayOf), this.itemsBySale([saleId])]);
    return {
      turn: turn ?? 0,
      status: row.saleStatus === "pagada" ? (row.status ?? "recibido") : null,
      paidAt: row.paidAt,
      startedAt: row.startedAt ?? null,
      dispatchedAt: row.dispatchedAt ?? null,
      items: items.get(saleId) ?? [],
    };
  }

  private async itemsBySale(saleIds: number[]) {
    const items = await this.db
      .select({ saleId: saleItems.saleId, name: saleItems.nameSnapshot, qty: saleItems.qty })
      .from(saleItems)
      .where(inArray(saleItems.saleId, saleIds))
      .orderBy(asc(saleItems.id));
    const bySale = new Map<number, KitchenItem[]>();
    for (const it of items) {
      const list = bySale.get(it.saleId) ?? [];
      list.push({ name: it.name, qty: it.qty });
      bySale.set(it.saleId, list);
    }
    return bySale;
  }
}
