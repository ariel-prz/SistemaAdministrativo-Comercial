import type { CategoryKind } from "@/db/schema";
import { ConflictError, NotFoundError, Product, Recipe, ValidationError, type Ingredient } from "@/domain";
import { isPackaging } from "@/lib/ingredients";
import type { ProductInput, ProductMediaInput, Repositories, UnitOfWork } from "../repositories";

/** Catálogo: productos, categorías y recetas. */
export class CatalogService {
  constructor(
    private readonly repos: Repositories,
    private readonly uow: UnitOfWork,
  ) {}

  /** Lo que ve el sitio público y el POS: solo productos activos. */
  listActive(kind?: CategoryKind) {
    return this.repos.products.list({ onlyActive: true, kind });
  }

  /** Productos activos junto con los nombres de los ingredientes comestibles de su receta. */
  async listWithIngredients(kinds?: CategoryKind[]): Promise<{ product: Product; ingredients: string[] }[]> {
    const all = await this.repos.products.list({ onlyActive: true });
    const products = kinds ? all.filter((p) => p.categoryKind && kinds.includes(p.categoryKind)) : all;
    const recipes = await this.repos.recipes.findByProducts(products.map((p) => p.id));
    const supplyIds = [...new Set([...recipes.values()].flatMap((r) => r.ingredients.map((i) => i.supplyId)))];
    const supplies = await this.repos.supplies.findManyByIds(supplyIds);
    const byId = new Map(supplies.map((s) => [s.id, s.name]));
    return products.map((product) => {
      const recipe = recipes.get(product.id);
      const ingredients = (recipe?.ingredients ?? [])
        .map((i) => byId.get(i.supplyId))
        .filter((name): name is string => Boolean(name) && !isPackaging(name!));
      return { product, ingredients };
    });
  }

  listFeatured() {
    return this.repos.products.list({ onlyActive: true, featured: true });
  }

  listAll() {
    return this.repos.products.list();
  }

  listCategories() {
    return this.repos.categories.list();
  }

  /** Nueva categoría al final de la lista. El nombre no se repite (sin distinguir mayúsculas). */
  async createCategory(input: { name: string; kind: CategoryKind }) {
    const all = await this.repos.categories.list();
    const name = input.name.trim();
    if (all.some((c) => c.name.toLocaleLowerCase("es") === name.toLocaleLowerCase("es"))) {
      throw new ConflictError(`Ya existe la categoría ${name}`);
    }
    const sort = all.reduce((m, c) => Math.max(m, c.sort), 0) + 1;
    return this.uow.run((tx) => tx.categories.create({ name, kind: input.kind, sort }));
  }

  async get(id: number): Promise<Product> {
    const product = await this.repos.products.findById(id);
    if (!product) throw new NotFoundError("Producto", id);
    return product;
  }

  async create(input: ProductInput): Promise<Product> {
    await this.assertCategory(input.categoryId);
    return this.uow.run((tx) => tx.products.create(input));
  }

  async update(id: number, input: Partial<ProductInput> & { active?: boolean }): Promise<Product> {
    await this.get(id);
    if (input.categoryId !== undefined) await this.assertCategory(input.categoryId);
    const { active, ...rest } = input;
    return this.uow.run(async (tx) => {
      if (active !== undefined) await tx.products.setActive(id, active);
      return (await tx.products.update(id, rest))!;
    });
  }

  async getRecipe(productId: number): Promise<Recipe> {
    await this.get(productId);
    return this.repos.recipes.findByProduct(productId);
  }

  /** Reemplaza la receta completa en una transacción. */
  async setRecipe(productId: number, ingredients: Ingredient[]): Promise<Recipe> {
    const recipe = new Recipe(productId, ingredients); // valida cantidades y duplicados
    await this.get(productId);
    const ids = recipe.ingredients.map((i) => i.supplyId);
    const found = await this.repos.supplies.findManyByIds(ids);
    const missing = ids.filter((id) => !found.some((s) => s.id === id));
    if (missing.length > 0) throw new ValidationError(`Insumos inexistentes: ${missing.join(", ")}`);
    await this.uow.run((tx) => tx.recipes.replace(recipe));
    return recipe;
  }

  /** Fotos y videos de la página pública del producto. */
  async listMedia(productId: number) {
    await this.get(productId);
    return this.repos.productMedia.listByProduct(productId);
  }

  async addMedia(productId: number, input: Omit<ProductMediaInput, "productId">) {
    await this.get(productId);
    return this.uow.run((tx) => tx.productMedia.create({ ...input, productId }));
  }

  async removeMedia(productId: number, mediaId: number) {
    const removed = await this.uow.run((tx) => tx.productMedia.delete(productId, mediaId));
    if (!removed) throw new NotFoundError("Medio", mediaId);
  }

  private async assertCategory(categoryId: number) {
    const all = await this.repos.categories.list();
    if (!all.some((c) => c.id === categoryId)) throw new NotFoundError("Categoría", categoryId);
  }
}
