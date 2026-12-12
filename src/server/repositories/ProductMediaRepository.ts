import { and, asc, eq, max } from "drizzle-orm";
import { productMedia, type MediaKind } from "@/db/schema";
import { ProductMedia } from "@/domain";
import { DrizzleRepository } from "./DrizzleRepository";

export type ProductMediaInput = {
  productId: number;
  kind: MediaKind;
  url: string;
  posterUrl?: string | null;
  alt?: string;
};

export interface ProductMediaRepository {
  /** Medios del producto en el orden en que se muestran. */
  listByProduct(productId: number): Promise<ProductMedia[]>;
  /** Agrega al final de la lista del producto. */
  create(input: ProductMediaInput): Promise<ProductMedia>;
  /** Borra solo si el medio pertenece a ese producto. */
  delete(productId: number, mediaId: number): Promise<boolean>;
}

const toEntity = (row: typeof productMedia.$inferSelect) => new ProductMedia(row);

export class DrizzleProductMediaRepository extends DrizzleRepository implements ProductMediaRepository {
  async listByProduct(productId: number) {
    const rows = await this.db
      .select()
      .from(productMedia)
      .where(eq(productMedia.productId, productId))
      .orderBy(asc(productMedia.sort), asc(productMedia.id));
    return rows.map(toEntity);
  }

  async create(input: ProductMediaInput) {
    const [{ last }] = await this.db
      .select({ last: max(productMedia.sort) })
      .from(productMedia)
      .where(eq(productMedia.productId, input.productId));
    const [row] = await this.db
      .insert(productMedia)
      .values({ ...input, posterUrl: input.posterUrl ?? null, alt: input.alt ?? "", sort: (last ?? -1) + 1 })
      .returning();
    return toEntity(row);
  }

  async delete(productId: number, mediaId: number) {
    const res = await this.db
      .delete(productMedia)
      .where(and(eq(productMedia.id, mediaId), eq(productMedia.productId, productId)));
    return res.rowsAffected > 0;
  }
}
