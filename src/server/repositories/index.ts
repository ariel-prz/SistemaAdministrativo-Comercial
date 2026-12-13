import type { Db } from "@/db/client";
import { clearAuditContext, writeAuditContext, type AuditActorSource } from "./AuditContext";
import { DrizzleAuditRepository, type AuditRepository } from "./AuditRepository";
import { DrizzleCashSessionRepository, type CashSessionRepository } from "./CashSessionRepository";
import { DrizzleLedgerRepository, type LedgerRepository } from "./LedgerRepository";
import { DrizzleKitchenRepository, type KitchenRepository } from "./KitchenRepository";
import { DrizzleLoyaltyRepository, type LoyaltyRepository } from "./LoyaltyRepository";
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
  audit: AuditRepository;
  cashSessions: CashSessionRepository;
  ledger: LedgerRepository;
  kitchen: KitchenRepository;
  loyalty: LoyaltyRepository;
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
    audit: new DrizzleAuditRepository(executor),
    cashSessions: new DrizzleCashSessionRepository(executor),
    ledger: new DrizzleLedgerRepository(executor),
    kitchen: new DrizzleKitchenRepository(executor),
    loyalty: new DrizzleLoyaltyRepository(executor),
  };
}

/**
 * Unidad de trabajo: todo lo que se haga con los repos que recibe `work`
 * se confirma junto o se deshace junto. Si `work` lanza, hay rollback.
 */
export interface UnitOfWork {
  run<T>(work: (repos: Repositories) => Promise<T>, options?: RunOptions): Promise<T>;
}

/** `reason` queda en cada fila de auditoría de la transacción (anulaciones, ajustes). */
export type RunOptions = { reason?: string | null };

/**
 * Con `audit`, cada transacción anota primero quién opera (tabla audit_context) y los
 * triggers copian ese dato a audit_log. Sin él, los triggers guardan origin = 'sin_contexto'.
 */
export class DrizzleUnitOfWork implements UnitOfWork {
  constructor(
    private readonly db: Db,
    private readonly audit?: AuditActorSource,
  ) {}

  run<T>(work: (repos: Repositories) => Promise<T>, options: RunOptions = {}): Promise<T> {
    // libSQL abre la transacción en modo "write" (BEGIN IMMEDIATE) por defecto.
    return this.db.transaction(async (tx) => {
      const actor = this.audit?.current() ?? null;
      if (actor) await writeAuditContext(tx, actor, options.reason ?? null);
      const result = await work(createRepositories(tx));
      // Se borra antes del commit para que la siguiente escritura no herede el usuario.
      // Si `work` lanza, el rollback se lleva el contexto junto con todo lo demás.
      if (actor) await clearAuditContext(tx);
      return result;
    });
  }
}

export type { Executor } from "./DrizzleRepository";
export * from "./AuditContext";
export * from "./AuditRepository";
export * from "./CashSessionRepository";
export * from "./CategoryRepository";
export * from "./LedgerRepository";
export * from "./LoyaltyRepository";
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
export * from "./KitchenRepository";
