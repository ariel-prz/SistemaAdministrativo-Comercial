import { and, count, desc, eq, gte, lt, sql, sum } from "drizzle-orm";
import { invoices, saleItems, sales, supplies, type PaymentMethod } from "@/db/schema";
import { DrizzleRepository } from "./DrizzleRepository";

export type Range = { from: Date; to: Date };

export type SalesSummary = { count: number; totalCents: number; ivaCents: number };
export type MethodBreakdown = { method: PaymentMethod; count: number; totalCents: number };
export type TopProduct = { productId: number; name: string; qty: number; totalCents: number };
export type DailyTotal = { day: number; totalCents: number; count: number };

/** Modelo de lectura del panel: solo consultas agregadas sobre ventas pagadas. */
export interface DashboardRepository {
  salesSummary(range: Range): Promise<SalesSummary>;
  byPaymentMethod(range: Range): Promise<MethodBreakdown[]>;
  topProducts(range: Range, limit: number): Promise<TopProduct[]>;
  /** Totales por día local; `day` = días desde 1970-01-01 en el huso dado. */
  dailyTotals(range: Range, utcOffsetMs: number): Promise<DailyTotal[]>;
  lowStockCount(): Promise<number>;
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
}
