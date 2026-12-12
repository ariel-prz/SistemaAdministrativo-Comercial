import { eq } from "drizzle-orm";
import { saleItems, sales } from "@/db/schema";
import type { CartLine, SaleTotals } from "@/domain";
import { DrizzleRepository } from "./DrizzleRepository";

export type NewSale = {
  userId: number;
  customerId: number;
  /** Turno de caja abierto en que se cobra. */
  cashSessionId: number;
  totals: SaleTotals;
  lines: CartLine[];
};

export type SaleItem = typeof saleItems.$inferSelect;

export interface SaleRepository {
  /** Inserta la venta y sus líneas (copia nombre y precio). Devuelve el id. */
  create(sale: NewSale): Promise<number>;
  markVoided(saleId: number): Promise<void>;
  listItems(saleId: number): Promise<SaleItem[]>;
}

export class DrizzleSaleRepository extends DrizzleRepository implements SaleRepository {
  async create({ userId, customerId, cashSessionId, totals, lines }: NewSale) {
    const [row] = await this.db
      .insert(sales)
      .values({
        userId,
        customerId,
        cashSessionId,
        subtotalCents: totals.subtotal.cents,
        discountCents: totals.discount.cents,
        ivaBps: totals.ivaRate.bps,
        ivaCents: totals.iva.cents,
        totalCents: totals.total.cents,
      })
      .returning({ id: sales.id });
    await this.db.insert(saleItems).values(
      lines.map((l) => ({
        saleId: row.id,
        productId: l.product.id,
        nameSnapshot: l.product.name,
        unitPriceCents: l.product.price.cents,
        qty: l.qty,
        lineTotalCents: l.lineTotal.cents,
      })),
    );
    return row.id;
  }

  async markVoided(saleId: number) {
    await this.db.update(sales).set({ status: "anulada" }).where(eq(sales.id, saleId));
  }

  listItems(saleId: number) {
    return this.db.select().from(saleItems).where(eq(saleItems.saleId, saleId));
  }
}
