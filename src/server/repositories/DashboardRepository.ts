import { and, asc, count, desc, eq, gte, inArray, like, lt, sql, sum } from "drizzle-orm";
import { invoices, saleItems, sales, stockMovements, supplies, type PaymentMethod } from "@/db/schema";
import { DrizzleRepository } from "./DrizzleRepository";

export type Range = { from: Date; to: Date };

export type SalesSummary = { count: number; totalCents: number; ivaCents: number };
export type MethodBreakdown = { method: PaymentMethod; count: number; totalCents: number };
export type TopProduct = { productId: number; name: string; qty: number; totalCents: number };
export type DailyTotal = { day: number; totalCents: number; count: number };
export type FlavorUsage = { supplyId: number; name: string; grams: number };

/** Un sabor es un insumo activo cuyo nombre empieza con "Helado de" (convención del catálogo). */
export const FLAVOR_PREFIX = "Helado de ";

/** Modelo de lectura del panel: solo consultas agregadas sobre ventas pagadas. */
export interface DashboardRepository {
  salesSummary(range: Range): Promise<SalesSummary>;
  byPaymentMethod(range: Range): Promise<MethodBreakdown[]>;
  topProducts(range: Range, limit: number): Promise<TopProduct[]>;
  /** Totales por día local; `day` = días desde 1970-01-01 en el huso dado. */
  dailyTotals(range: Range, utcOffsetMs: number): Promise<DailyTotal[]>;
  lowStockCount(): Promise<number>;
  /** Gramos de cada sabor gastados en ventas pagadas del rango. Incluye sabores con 0. */
  flavorUsage(range: Range): Promise<FlavorUsage[]>;
}

const paidIn = (range: Range) =>
  and(eq(sales.status, "pagada"), gte(sales.createdAt, range.from), lt(sales.createdAt, range.to));

export class DrizzleDashboardRepository extends DrizzleRepository implements DashboardRepository {
  async salesSummary(range: Range) {
    const [row] = await this.db
      .select({ count: count(), total: sum(sales.totalCents), iva: sum(sales.ivaCents) })
      .from(sales)
      .where(paidIn(range));
    return { count: row.count, totalCents: Number(row.total ?? 0), ivaCents: Number(row.iva ?? 0) };
  }

  async byPaymentMethod(range: Range) {
    const rows = await this.db
      .select({ method: invoices.paymentMethod, count: count(), total: sum(sales.totalCents) })
      .from(sales)
      .innerJoin(invoices, eq(invoices.saleId, sales.id))
      .where(paidIn(range))
      .groupBy(invoices.paymentMethod);
    return rows.map((r) => ({ method: r.method, count: r.count, totalCents: Number(r.total ?? 0) }));
  }

  async topProducts(range: Range, limit: number) {
    const qty = sum(saleItems.qty);
    const rows = await this.db
      .select({
        productId: saleItems.productId,
        name: sql<string>`max(${saleItems.nameSnapshot})`,
        qty,
        total: sum(saleItems.lineTotalCents),
      })
      .from(saleItems)
      .innerJoin(sales, eq(saleItems.saleId, sales.id))
      .where(paidIn(range))
      .groupBy(saleItems.productId)
      .orderBy(desc(qty))
      .limit(limit);
    return rows.map((r) => ({
      productId: r.productId,
      name: r.name,
      qty: Number(r.qty ?? 0),
      totalCents: Number(r.total ?? 0),
    }));
  }

  async dailyTotals(range: Range, utcOffsetMs: number) {
    const day = sql<number>`cast((${sales.createdAt} + ${utcOffsetMs}) / 86400000 as integer)`;
    const rows = await this.db
      .select({ day, total: sum(sales.totalCents), count: count() })
      .from(sales)
      .where(paidIn(range))
      .groupBy(day)
      .orderBy(day);
    return rows.map((r) => ({ day: Number(r.day), totalCents: Number(r.total ?? 0), count: r.count }));
  }

  async lowStockCount() {
    const [row] = await this.db
      .select({ n: count() })
      .from(supplies)
      .where(and(eq(supplies.active, true), sql`${supplies.stockQty} <= ${supplies.minQty}`));
    return row.n;
  }

  async flavorUsage(range: Range) {
    const flavors = await this.db
      .select({ id: supplies.id, name: supplies.name })
      .from(supplies)
      .where(and(eq(supplies.active, true), like(supplies.name, `${FLAVOR_PREFIX}%`)))
      .orderBy(asc(supplies.name));
    if (flavors.length === 0) return [];
    // Movimientos "venta" van con signo negativo. Las ventas anuladas quedan fuera por paidIn.
    const used = sql<number>`-sum(${stockMovements.qty})`;
    const rows = await this.db
      .select({ supplyId: stockMovements.supplyId, grams: used })
      .from(stockMovements)
      .innerJoin(sales, eq(stockMovements.saleId, sales.id))
      .where(and(eq(stockMovements.type, "venta"), inArray(stockMovements.supplyId, flavors.map((f) => f.id)), paidIn(range)))
      .groupBy(stockMovements.supplyId);
    const bySupply = new Map(rows.map((r) => [r.supplyId, Number(r.grams ?? 0)]));
    return flavors.map((f) => ({ supplyId: f.id, name: f.name, grams: bySupply.get(f.id) ?? 0 }));
  }
}
