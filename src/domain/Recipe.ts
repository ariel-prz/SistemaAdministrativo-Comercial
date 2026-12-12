import { ValidationError } from "./errors";

export type Ingredient = { supplyId: number; qty: number };

/** Cuánto insumo consume UNA unidad de un producto. */
export class Recipe {
  readonly ingredients: readonly Ingredient[];

  constructor(
    readonly productId: number,
    ingredients: Ingredient[],
  ) {
    const seen = new Set<number>();
    for (const i of ingredients) {
      if (!Number.isInteger(i.qty) || i.qty <= 0) {
        throw new ValidationError(`Cantidad de receta inválida: ${i.qty}`);
      }
      if (seen.has(i.supplyId)) {
        throw new ValidationError(`Insumo ${i.supplyId} repetido en la receta`);
      }
      seen.add(i.supplyId);
    }
    this.ingredients = Object.freeze([...ingredients]);
  }

  static empty(productId: number): Recipe {
    return new Recipe(productId, []);
  }

  /** Insumos que consumen `units` unidades del producto. */
  requirementsFor(units: number): Ingredient[] {
    return this.ingredients.map((i) => ({ supplyId: i.supplyId, qty: i.qty * units }));
  }
}
