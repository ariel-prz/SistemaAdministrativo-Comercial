import type { SupplyUnit } from "@/db/schema";
import { Product, ProductMedia, Slug } from "@/domain";
import { isPackaging } from "@/lib/ingredients";
import type { Repositories } from "../repositories";

export type PublicIngredient = { name: string; qty: number; unit: SupplyUnit };

export type ProductPage = {
  product: Product;
  slug: string;
  categoryName: string | null;
  ingredients: PublicIngredient[];
  media: ProductMedia[];
  /** El primer video, si hay: va arriba, en grande. */
  heroVideo: ProductMedia | null;
  related: { product: Product; slug: string }[];
};

const RELATED_MAX = 4;

/**
 * Páginas públicas de producto (/menu/[slug]). Solo lectura, solo productos activos.
 * El slug se deriva del nombre con `Slug.assign`, igual en el menú y en el detalle.
 */
export class ProductPageService {
  constructor(private readonly repos: Repositories) {}

  /** Productos activos con su slug, en el orden del menú. */
  async listWithSlugs(): Promise<{ product: Product; slug: string }[]> {
    const products = await this.repos.products.list({ onlyActive: true });
    const slugs = Slug.assign(products);
    return products.map((product) => ({ product, slug: slugs.get(product.id)! }));
  }

  async bySlug(slug: string): Promise<ProductPage | null> {
    const all = await this.listWithSlugs();
    const hit = all.find((x) => x.slug === slug);
    if (!hit) return null;
    const { product } = hit;

    const [categories, recipe, media] = await Promise.all([
      this.repos.categories.list(),
      this.repos.recipes.findByProduct(product.id),
      this.safeMedia(product.id),
    ]);
    const supplies = await this.repos.supplies.findManyByIds(recipe.ingredients.map((i) => i.supplyId));
    const byId = new Map(supplies.map((s) => [s.id, s]));
    const ingredients = recipe.ingredients.flatMap((i) => {
      const s = byId.get(i.supplyId);
      return s && !isPackaging(s.name) ? [{ name: s.name, qty: i.qty, unit: s.unit }] : [];
    });

    return {
      product,
      slug: hit.slug,
      categoryName: categories.find((c) => c.id === product.categoryId)?.name ?? null,
      ingredients,
      media,
      heroVideo: media.find((m) => m.isVideo) ?? null,
      related: all.filter((x) => x.product.categoryId === product.categoryId && x.product.id !== product.id).slice(0, RELATED_MAX),
    };
  }

  /**
   * Los medios son un extra: si la tabla aún no existe (migración pendiente)
   * o la consulta falla, la página sale igual, sin fotos ni video.
   */
  private async safeMedia(productId: number): Promise<ProductMedia[]> {
    try {
      return await this.repos.productMedia.listByProduct(productId);
    } catch (e) {
      console.error("[product-page] no se pudieron leer los medios", e);
      return [];
    }
  }
}
