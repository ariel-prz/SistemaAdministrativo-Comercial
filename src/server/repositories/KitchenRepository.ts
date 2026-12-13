import { and, asc, eq, gte, inArray, lt } from "drizzle-orm";
import { customers, kitchenOrders, saleItems, sales } from "@/db/schema";
import { FINAL_CONSUMER_ID, KitchenOrder, type DayRange, type KitchenStatus } from "@/domain";
import { DrizzleRepository } from "./DrizzleRepository";

export type KitchenChange = { saleId: number; from: KitchenStatus; to: KitchenStatus; userId: number; at: Date };

export interface KitchenRepository {
  /** Pedidos pagados (no anulados) del rango, del más antiguo al más nuevo. */
  listForRange(range: DayRange): Promise<KitchenOrder[]>;
  /** Estado en cocina de una venta pagada; null si no existe o está anulada. */
  findStatus(saleId: number): Promise<KitchenStatus | null>;
  /** Cambia el estado solo si sigue en `from` (dos pantallas a la vez). Devuelve si cambió. */
  setStatus(change: KitchenChange): Promise<boolean>;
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

    const items = await this.db
      .select({ saleId: saleItems.saleId, name: saleItems.nameSnapshot, qty: saleItems.qty })
      .from(saleItems)
      .where(inArray(saleItems.saleId, rows.map((r) => r.saleId)))
      .orderBy(asc(saleItems.id));
    const bySale = new Map<number, { name: string; qty: number }[]>();
    for (const it of items) {
      const list = bySale.get(it.saleId) ?? [];
      list.push({ name: it.name, qty: it.qty });
      bySale.set(it.saleId, list);
    }

    return rows.map(
      (r) =>
        new KitchenOrder({
          saleId: r.saleId,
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
}
