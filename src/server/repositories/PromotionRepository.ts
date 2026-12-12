import { desc, eq } from "drizzle-orm";
import { promotions } from "@/db/schema";
import { Promotion } from "@/domain";
import { DrizzleRepository } from "./DrizzleRepository";

export type PromotionInput = {
  title: string;
  description?: string;
  imageUrl?: string | null;
  active?: boolean;
  startsAt?: Date | null;
  endsAt?: Date | null;
};

export interface PromotionRepository {
  findById(id: number): Promise<Promotion | null>;
  /** Todas, las más recientes primero. El filtro de vigencia lo aplica el dominio. */
  list(filter?: { onlyActive?: boolean }): Promise<Promotion[]>;
  create(input: PromotionInput): Promise<Promotion>;
  update(id: number, input: Partial<PromotionInput>): Promise<Promotion | null>;
  delete(id: number): Promise<boolean>;
}

export class DrizzlePromotionRepository extends DrizzleRepository implements PromotionRepository {
  async findById(id: number) {
    const [row] = await this.db.select().from(promotions).where(eq(promotions.id, id));
    return row ? new Promotion(row) : null;
  }

  async list(filter: { onlyActive?: boolean } = {}) {
    const rows = await this.db
      .select()
      .from(promotions)
      .where(filter.onlyActive ? eq(promotions.active, true) : undefined)
      .orderBy(desc(promotions.id));
    return rows.map((r) => new Promotion(r));
  }

  async create(input: PromotionInput) {
    const [row] = await this.db.insert(promotions).values(input).returning();
    return new Promotion(row);
  }

  async update(id: number, input: Partial<PromotionInput>) {
    if (Object.keys(input).length > 0) {
      await this.db.update(promotions).set(input).where(eq(promotions.id, id));
    }
    return this.findById(id);
  }

  async delete(id: number) {
    const res = await this.db.delete(promotions).where(eq(promotions.id, id));
    return res.rowsAffected === 1;
  }
}
