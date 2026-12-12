import { and, asc, eq, gte, inArray, lte, sql } from "drizzle-orm";
import { supplies, type SupplyUnit } from "@/db/schema";
import { Supply } from "@/domain";
import { DrizzleRepository } from "./DrizzleRepository";

export type SupplyInput = { name: string; unit: SupplyUnit; stockQty?: number; minQty?: number };

export interface SupplyRepository {
  findById(id: number): Promise<Supply | null>;
  findManyByIds(ids: number[]): Promise<Supply[]>;
  list(filter?: { onlyActive?: boolean; onlyLow?: boolean }): Promise<Supply[]>;
  create(input: SupplyInput): Promise<Supply>;
  update(id: number, input: Partial<Omit<SupplyInput, "stockQty">> & { active?: boolean }): Promise<Supply | null>;
  /**
   * Descuento atómico con guarda: `stock_qty >= qty`.
   * Devuelve false si no alcanzaba (no se tocó la fila).
   */
  decrement(id: number, qty: number): Promise<boolean>;
  increment(id: number, qty: number): Promise<void>;
}

export class DrizzleSupplyRepository extends DrizzleRepository implements SupplyRepository {
  async findById(id: number) {
    const [row] = await this.db.select().from(supplies).where(eq(supplies.id, id));
    return row ? new Supply(row) : null;
  }

  async findManyByIds(ids: number[]) {
    if (ids.length === 0) return [];
    const rows = await this.db.select().from(supplies).where(inArray(supplies.id, ids));
    return rows.map((r) => new Supply(r));
  }

  async list(filter: { onlyActive?: boolean; onlyLow?: boolean } = {}) {
    const rows = await this.db
      .select()
      .from(supplies)
      .where(
        and(
          filter.onlyActive ? eq(supplies.active, true) : undefined,
          filter.onlyLow ? lte(supplies.stockQty, supplies.minQty) : undefined,
        ),
      )
      .orderBy(asc(supplies.name));
    return rows.map((r) => new Supply(r));
  }

  async create(input: SupplyInput) {
    const [row] = await this.db.insert(supplies).values(input).returning();
    return new Supply(row);
  }

  async update(id: number, input: Partial<Omit<SupplyInput, "stockQty">> & { active?: boolean }) {
    if (Object.keys(input).length > 0) {
      await this.db.update(supplies).set(input).where(eq(supplies.id, id));
    }
    return this.findById(id);
  }

  async decrement(id: number, qty: number) {
    const res = await this.db
      .update(supplies)
      .set({ stockQty: sql`${supplies.stockQty} - ${qty}` })
      .where(and(eq(supplies.id, id), gte(supplies.stockQty, qty)));
    return res.rowsAffected === 1;
  }

  async increment(id: number, qty: number) {
    await this.db
      .update(supplies)
      .set({ stockQty: sql`${supplies.stockQty} + ${qty}` })
      .where(eq(supplies.id, id));
  }
}
