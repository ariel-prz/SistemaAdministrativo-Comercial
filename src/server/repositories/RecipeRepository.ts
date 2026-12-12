import { eq, inArray } from "drizzle-orm";
import { recipes } from "@/db/schema";
import { Recipe } from "@/domain";
import { DrizzleRepository } from "./DrizzleRepository";

export interface RecipeRepository {
  findByProduct(productId: number): Promise<Recipe>;
  /** Mapa productId -> receta. Los productos sin receta no aparecen. */
  findByProducts(productIds: number[]): Promise<Map<number, Recipe>>;
  /** Reemplaza la receta completa del producto. */
  replace(recipe: Recipe): Promise<void>;
}

export class DrizzleRecipeRepository extends DrizzleRepository implements RecipeRepository {
  async findByProduct(productId: number) {
    return (await this.findByProducts([productId])).get(productId) ?? Recipe.empty(productId);
  }

  async findByProducts(productIds: number[]) {
    const map = new Map<number, Recipe>();
    if (productIds.length === 0) return map;
    const rows = await this.db.select().from(recipes).where(inArray(recipes.productId, productIds));
    const grouped = new Map<number, { supplyId: number; qty: number }[]>();
    for (const r of rows) {
      const list = grouped.get(r.productId) ?? [];
      list.push({ supplyId: r.supplyId, qty: r.qty });
      grouped.set(r.productId, list);
    }
    for (const [productId, ingredients] of grouped) map.set(productId, new Recipe(productId, ingredients));
    return map;
  }

  /** Llamar dentro de una transacción (UnitOfWork) para que borrar e insertar sea atómico. */
  async replace(recipe: Recipe) {
    await this.db.delete(recipes).where(eq(recipes.productId, recipe.productId));
    if (recipe.ingredients.length > 0) {
      await this.db
        .insert(recipes)
        .values(recipe.ingredients.map((i) => ({ productId: recipe.productId, ...i })));
    }
  }
}
