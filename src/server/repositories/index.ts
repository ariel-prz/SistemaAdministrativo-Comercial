import type { Db } from "@/db/client";
import { DrizzleCategoryRepository, type CategoryRepository } from "./CategoryRepository";
import { DrizzleCustomerRepository, type CustomerRepository } from "./CustomerRepository";
import { DrizzleDashboardRepository, type DashboardRepository } from "./DashboardRepository";
import type { Executor } from "./DrizzleRepository";
import { DrizzleInvoiceRepository, type InvoiceRepository } from "./InvoiceRepository";
import { DrizzlePaymentRepository, type PaymentRepository } from "./PaymentRepository";
import { DrizzleProductMediaRepository, type ProductMediaRepository } from "./ProductMediaRepository";
import { DrizzleProductRepository, type ProductRepository } from "./ProductRepository";
import { DrizzlePromotionRepository, type PromotionRepository } from "./PromotionRepository";
import { DrizzleRecipeRepository, type RecipeRepository } from "./RecipeRepository";
import { DrizzleSaleRepository, type SaleRepository } from "./SaleRepository";
import { DrizzleSettingsRepository, type SettingsRepository } from "./SettingsRepository";
import { DrizzleStockMovementRepository, type StockMovementRepository } from "./StockMovementRepository";
import { DrizzleSupplyRepository, type SupplyRepository } from "./SupplyRepository";
import { DrizzleUserRepository, type UserRepository } from "./UserRepository";

/** Todos los repositorios, ligados a un mismo ejecutor (db o transacción). */
export interface Repositories {
  settings: SettingsRepository;
  categories: CategoryRepository;
  products: ProductRepository;
  productMedia: ProductMediaRepository;
  recipes: RecipeRepository;
  supplies: SupplyRepository;
  stockMovements: StockMovementRepository;
  customers: CustomerRepository;
  sales: SaleRepository;
  payments: PaymentRepository;
  invoices: InvoiceRepository;
  dashboard: DashboardRepository;
  users: UserRepository;
  promotions: PromotionRepository;
}

export function createRepositories(executor: Executor): Repositories {
  return {
    settings: new DrizzleSettingsRepository(executor),
    categories: new DrizzleCategoryRepository(executor),
    products: new DrizzleProductRepository(executor),
    productMedia: new DrizzleProductMediaRepository(executor),
    recipes: new DrizzleRecipeRepository(executor),
    supplies: new DrizzleSupplyRepository(executor),
    stockMovements: new DrizzleStockMovementRepository(executor),
    customers: new DrizzleCustomerRepository(executor),
    sales: new DrizzleSaleRepository(executor),
    payments: new DrizzlePaymentRepository(executor),
    invoices: new DrizzleInvoiceRepository(executor),
    dashboard: new DrizzleDashboardRepository(executor),
    users: new DrizzleUserRepository(executor),
    promotions: new DrizzlePromotionRepository(executor),
  };
}

/**
 * Unidad de trabajo: todo lo que se haga con los repos que recibe `work`
 * se confirma junto o se deshace junto. Si `work` lanza, hay rollback.
 */
export interface UnitOfWork {
  run<T>(work: (repos: Repositories) => Promise<T>): Promise<T>;
}

export class DrizzleUnitOfWork implements UnitOfWork {
  constructor(private readonly db: Db) {}

  run<T>(work: (repos: Repositories) => Promise<T>): Promise<T> {
    // libSQL abre la transacción en modo "write" por defecto.
    return this.db.transaction((tx) => work(createRepositories(tx)));
  }
}

export type { Executor } from "./DrizzleRepository";
export * from "./CategoryRepository";
export * from "./CustomerRepository";
export * from "./DashboardRepository";
export * from "./InvoiceRepository";
export * from "./PaymentRepository";
export * from "./ProductMediaRepository";
export * from "./ProductRepository";
export * from "./PromotionRepository";
export * from "./RecipeRepository";
export * from "./SaleRepository";
export * from "./SettingsRepository";
export * from "./StockMovementRepository";
export * from "./SupplyRepository";
export * from "./UserRepository";
