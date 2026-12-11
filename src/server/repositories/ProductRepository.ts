import { and, asc, eq, getTableColumns, inArray } from "drizzle-orm";
import { categories, products, type CategoryKind } from "@/db/schema";
import { Money, Product } from "@/domain";
import { DrizzleRepository } from "./DrizzleRepository";

export type ProductInput = {
  categoryId: number;
  name: string;
  description?: string;
  priceCents: number;
  imageUrl?: string | null;
  layerColor?: string | null;
  featured?: boolean;
  active?: boolean;
};

export type ProductFilter = { onlyActive?: boolean; kind?: CategoryKind; featured?: boolean };

export interface ProductRepository {
  findById(id: number): Promise<Product | null>;
  findManyByIds(ids: number[]): Promise<Product[]>;
  list(filter?: ProductFilter): Promise<Product[]>;
  create(input: ProductInput): Promise<Product>;
  update(id: number, input: Partial<ProductInput>): Promise<Product | null>;
  setActive(id: number, active: boolean): Promise<boolean>;
}

type Row = typeof products.$inferSelect & { kind: CategoryKind | null };

function toEntity(row: Row): Product {
  return new Product({
    id: row.id,
    categoryId: row.categoryId,
    categoryKind: row.kind ?? undefined,
    name: row.name,
    description: row.description,
    price: Money.of(row.priceCents),
    imageUrl: row.imageUrl,
    layerColor: row.layerColor,
    active: row.active,
    featured: row.featured,
    updatedAt: row.updatedAt,
  });
}

export class DrizzleProductRepository extends DrizzleRepository implements ProductRepository {
  private query() {
    return this.db
      .select({ ...getTableColumns(products), kind: categories.kind })
      .from(products)
      .leftJoin(categories, eq(products.categoryId, categories.id));
  }

  async findById(id: number) {
    const [row] = await this.query().where(eq(products.id, id));
    return row ? toEntity(row) : null;
  }

  async findManyByIds(ids: number[]) {
    if (ids.length === 0) return [];
    const rows = await this.query().where(inArray(products.id, ids));
    return rows.map(toEntity);
  }

  async list(filter: ProductFilter = {}) {
    const conditions = [
      filter.onlyActive ? eq(products.active, true) : undefined,
      filter.kind ? eq(categories.kind, filter.kind) : undefined,
      filter.featured !== undefined ? eq(products.featured, filter.featured) : undefined,
    ];
    const rows = await this.query()
      .where(and(...conditions))
      .orderBy(asc(categories.sort), asc(products.name));
    return rows.map(toEntity);
  }

  async create(input: ProductInput) {
    const [row] = await this.db.insert(products).values(input).returning({ id: products.id });
    return (await this.findById(row.id))!;
  }

  async update(id: number, input: Partial<ProductInput>) {
    if (Object.keys(input).length > 0) {
      await this.db.update(products).set(input).where(eq(products.id, id));
    }
    return this.findById(id);
  }

  async setActive(id: number, active: boolean) {
    const res = await this.db.update(products).set({ active }).where(eq(products.id, id));
    return res.rowsAffected > 0;
  }
}

