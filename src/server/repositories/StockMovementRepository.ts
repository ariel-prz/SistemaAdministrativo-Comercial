import { desc, eq } from "drizzle-orm";
import { stockMovements, type MovementType } from "@/db/schema";
import { DrizzleRepository } from "./DrizzleRepository";

export type StockMovement = typeof stockMovements.$inferSelect;
export type NewStockMovement = {
  supplyId: number;
  type: MovementType;
  /** Con signo: + entra, - sale. */
  qty: number;
  saleId?: number | null;
  invoiceId?: number | null;
  userId?: number | null;
  note?: string | null;
};

export interface StockMovementRepository {
  addMany(movements: NewStockMovement[]): Promise<void>;
  listBySupply(supplyId: number, limit?: number): Promise<StockMovement[]>;
  listBySale(saleId: number): Promise<StockMovement[]>;
}

export class DrizzleStockMovementRepository extends DrizzleRepository implements StockMovementRepository {
  async addMany(movements: NewStockMovement[]) {
    if (movements.length > 0) await this.db.insert(stockMovements).values(movements);
  }

  listBySupply(supplyId: number, limit = 100) {
    return this.db
      .select()
      .from(stockMovements)
      .where(eq(stockMovements.supplyId, supplyId))
      .orderBy(desc(stockMovements.createdAt), desc(stockMovements.id))
      .limit(limit);
  }

  listBySale(saleId: number) {
    return this.db.select().from(stockMovements).where(eq(stockMovements.saleId, saleId));
  }
}
