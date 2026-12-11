import { asc } from "drizzle-orm";
import { categories, type CategoryKind } from "@/db/schema";
import { DrizzleRepository } from "./DrizzleRepository";

export type Category = { id: number; name: string; kind: CategoryKind; sort: number };

export interface CategoryRepository {
  list(): Promise<Category[]>;
  create(input: Omit<Category, "id">): Promise<Category>;
}

export class DrizzleCategoryRepository extends DrizzleRepository implements CategoryRepository {
  list() {
    return this.db.select().from(categories).orderBy(asc(categories.sort), asc(categories.name));
  }

  async create(input: Omit<Category, "id">) {
    const [row] = await this.db.insert(categories).values(input).returning();
    return row;
  }
}
