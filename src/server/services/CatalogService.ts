import type { CategoryKind } from "@/db/schema";
import { ConflictError, NotFoundError, Product, Recipe, ValidationError, type Ingredient } from "@/domain";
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
