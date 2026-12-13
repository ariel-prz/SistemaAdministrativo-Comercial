/**
 * Composición de la app (composition root). Aquí, y solo aquí, se crean los
 * repositorios Drizzle y se inyectan en los servicios por constructor.
 * Sin framework de DI: es un objeto que se construye una vez por proceso.
 */
import { db, type Db } from "@/db/client";
import { PaymentSimulator } from "@/domain";
import { createRepositories, DrizzleUnitOfWork } from "./repositories";
import { requestScope } from "./RequestScope";
import { TrackingCodec } from "./TrackingCodec";
import { AuthService } from "./services/AuthService";
import {
  AuditService,
  CashSessionService,
  LedgerService,
  KitchenService,
  LoyaltyService,
  CatalogService,
  DashboardService,
  InventoryService,
  InvoiceService,
  ProductPageService,
  PromotionService,
  SaleService,
  SettingsService,
} from "./services";

export function buildContainer(database: Db, codec: TrackingCodec = TrackingCodec.fromEnv()) {
  const repos = createRepositories(database);
  const uow = new DrizzleUnitOfWork(database, requestScope);
  const payments = new PaymentSimulator();
  const settings = new SettingsService(repos, uow);
  return {
    repos,
    payments,
    auth: new AuthService(repos.users),
    settings,
    catalog: new CatalogService(repos, uow),
    inventory: new InventoryService(repos, uow),
    sales: new SaleService(repos, uow, payments),
    invoices: new InvoiceService(repos, uow, settings),
    dashboard: new DashboardService(repos),
    promotions: new PromotionService(repos),
    productPages: new ProductPageService(repos),
    audit: new AuditService(repos),
    cash: new CashSessionService(repos, uow),
    ledger: new LedgerService(repos, uow),
    kitchen: new KitchenService(repos, uow, undefined, undefined, codec),
    loyalty: new LoyaltyService(repos, uow),
  };
}

export type Container = ReturnType<typeof buildContainer>;

let instance: Container | undefined;

/**
 * Contenedor de la app con la base configurada en TURSO_DATABASE_URL.
 * `db` es perezoso: construir el contenedor no abre la conexión.
 */
export function getContainer(): Container {
  return (instance ??= buildContainer(db));
}
