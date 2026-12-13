/**
 * Esquema de La Rosinelda (Turso / SQLite).
 *
 * Reglas:
 * - Todo importe es entero en centavos (sufijo _cents).
 * - El IVA se guarda en puntos básicos (1500 = 15 %).
 * - Las cantidades de insumo son enteras (g, ml o unidad).
 * - Las fechas son timestamps en milisegundos UTC.
 * - Productos e insumos se desactivan, nunca se borran.
 */
import { relations, sql } from "drizzle-orm";
import {
  check,
  index,
  integer,
  primaryKey,
  sqliteTable,
  text,
  type AnySQLiteColumn,
  uniqueIndex,
} from "drizzle-orm/sqlite-core";

export const ROLES = ["admin", "cajero"] as const;
export const CATEGORY_KINDS = ["sabor", "cono", "copa", "topping", "bebida"] as const;
export const SUPPLY_UNITS = ["g", "ml", "unidad"] as const;
export const MOVEMENT_TYPES = ["ingreso", "venta", "anulacion", "ajuste"] as const;
export const SALE_STATUSES = ["pagada", "anulada"] as const;
export const PAYMENT_METHODS = ["efectivo", "tarjeta", "transferencia"] as const;
export const PAYMENT_STATUSES = ["aprobado", "rechazado"] as const;
export const MEDIA_KINDS = ["imagen", "video"] as const;
export const CASH_SESSION_STATUSES = ["abierta", "cerrada"] as const;
/** Avance de un pedido en cocina, solo hacia adelante. */
export const KITCHEN_STATUSES = ["recibido", "en_preparacion", "despachado"] as const;
export const LEDGER_ACCOUNTS = ["efectivo", "banco"] as const;
export const LEDGER_KINDS = [
  "saldo_inicial",
  "ventas",
  "diferencia_caja",
  "pago_proveedor",
  "impuesto",
  "ingreso_adicional",
  "transferencia",
  "correccion",
] as const;

export type Role = (typeof ROLES)[number];
export type CategoryKind = (typeof CATEGORY_KINDS)[number];
export type SupplyUnit = (typeof SUPPLY_UNITS)[number];
export type MovementType = (typeof MOVEMENT_TYPES)[number];
export type SaleStatus = (typeof SALE_STATUSES)[number];
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];
export type PaymentStatus = (typeof PAYMENT_STATUSES)[number];
export type MediaKind = (typeof MEDIA_KINDS)[number];
export type CashSessionStatus = (typeof CASH_SESSION_STATUSES)[number];
export type KitchenStatus = (typeof KITCHEN_STATUSES)[number];
export type LedgerAccount = (typeof LEDGER_ACCOUNTS)[number];
export type LedgerKind = (typeof LEDGER_KINDS)[number];

const inList = (values: readonly string[]) =>
  sql.raw(values.map((v) => `'${v}'`).join(", "));

const createdAt = () =>
  integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date());

/** Configuración clave-valor: iva_bps, nombre, dirección, RUC. */
export const settings = sqliteTable("settings", {
  key: text("key").primaryKey(),
  value: text("value").notNull(),
});

export const users = sqliteTable(
  "users",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    name: text("name").notNull(),
    email: text("email").notNull(),
    passwordHash: text("password_hash").notNull(),
    role: text("role", { enum: ROLES }).notNull(),
    active: integer("active", { mode: "boolean" }).notNull().default(true),
    createdAt: createdAt(),
  },
  (t) => [
    uniqueIndex("users_email_unique").on(t.email),
    check("users_role_check", sql`${t.role} in (${inList(ROLES)})`),
  ],
);

export const categories = sqliteTable(
  "categories",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    name: text("name").notNull(),
    kind: text("kind", { enum: CATEGORY_KINDS }).notNull(),
    sort: integer("sort").notNull().default(0),
  },
  (t) => [
    uniqueIndex("categories_name_unique").on(t.name),
    check("categories_kind_check", sql`${t.kind} in (${inList(CATEGORY_KINDS)})`),
  ],
);

export const products = sqliteTable(
  "products",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    categoryId: integer("category_id")
      .notNull()
      .references(() => categories.id),
    name: text("name").notNull(),
    description: text("description").notNull().default(""),
    /** Precio de venta CON IVA incluido. */
    priceCents: integer("price_cents").notNull(),
    imageUrl: text("image_url"),
    /** Color HEX de la capa en "Arma tu helado" (ej. #8E2A5B para mora). */
    layerColor: text("layer_color"),
    active: integer("active", { mode: "boolean" }).notNull().default(true),
    featured: integer("featured", { mode: "boolean" }).notNull().default(false),
    updatedAt: integer("updated_at", { mode: "timestamp_ms" })
      .notNull()
      .$defaultFn(() => new Date())
      .$onUpdateFn(() => new Date()),
  },
  (t) => [
    index("products_category_idx").on(t.categoryId),
    check("products_price_check", sql`${t.priceCents} >= 0`),
  ],
);

export const supplies = sqliteTable(
  "supplies",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    name: text("name").notNull(),
    unit: text("unit", { enum: SUPPLY_UNITS }).notNull(),
    stockQty: integer("stock_qty").notNull().default(0),
    minQty: integer("min_qty").notNull().default(0),
    active: integer("active", { mode: "boolean" }).notNull().default(true),
  },
  (t) => [
    uniqueIndex("supplies_name_unique").on(t.name),
    check("supplies_unit_check", sql`${t.unit} in (${inList(SUPPLY_UNITS)})`),
    // Red de seguridad: el stock nunca queda negativo aunque falle la validación previa.
    check("supplies_stock_check", sql`${t.stockQty} >= 0`),
    check("supplies_min_check", sql`${t.minQty} >= 0`),
  ],
);

/** Cuánto insumo consume UNA unidad del producto. */
export const recipes = sqliteTable(
  "recipes",
  {
    productId: integer("product_id")
      .notNull()
      .references(() => products.id),
    supplyId: integer("supply_id")
      .notNull()
      .references(() => supplies.id),
    qty: integer("qty").notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.productId, t.supplyId] }),
    check("recipes_qty_check", sql`${t.qty} > 0`),
  ],
);

/**
 * Fotos y videos de la página pública de cada producto (/menu/[slug]).
 * Tabla aparte para no tocar `products`: si la migración aún no corrió,
 * el catálogo y el POS siguen funcionando y la página sale sin medios.
 */
export const productMedia = sqliteTable(
  "product_media",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    productId: integer("product_id")
      .notNull()
      .references(() => products.id),
    kind: text("kind", { enum: MEDIA_KINDS }).notNull(),
    url: text("url").notNull(),
    /** Imagen fija que se ve antes de que cargue el video. */
    posterUrl: text("poster_url"),
    alt: text("alt").notNull().default(""),
    sort: integer("sort").notNull().default(0),
    createdAt: createdAt(),
  },
  (t) => [
    index("product_media_product_idx").on(t.productId, t.sort),
    check("product_media_kind_check", sql`${t.kind} in (${inList(MEDIA_KINDS)})`),
  ],
);

export const customers = sqliteTable(
  "customers",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    /** Cédula o RUC. "9999999999" = Consumidor final. */
    idNumber: text("id_number").notNull(),
    name: text("name").notNull(),
    email: text("email"),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex("customers_id_number_unique").on(t.idNumber)],
);

/** Una venta solo existe si el pago fue aprobado. */
export const sales = sqliteTable(
  "sales",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id),
    customerId: integer("customer_id")
      .notNull()
      .references(() => customers.id),
    /** Turno de caja en que se cobró. Nulo solo en ventas anteriores al módulo de caja. */
    cashSessionId: integer("cash_session_id").references((): AnySQLiteColumn => cashSessions.id),
    status: text("status", { enum: SALE_STATUSES }).notNull().default("pagada"),
    /** Base imponible (sin IVA). subtotal + iva = total. */
    subtotalCents: integer("subtotal_cents").notNull(),
    discountCents: integer("discount_cents").notNull().default(0),
    ivaBps: integer("iva_bps").notNull(),
    ivaCents: integer("iva_cents").notNull(),
    totalCents: integer("total_cents").notNull(),
    createdAt: createdAt(),
  },
  (t) => [
    index("sales_created_idx").on(t.createdAt),
    index("sales_status_created_idx").on(t.status, t.createdAt),
    index("sales_cash_session_idx").on(t.cashSessionId),
    check("sales_status_check", sql`${t.status} in (${inList(SALE_STATUSES)})`),
    check(
      "sales_amounts_check",
      sql`${t.subtotalCents} >= 0 and ${t.ivaCents} >= 0 and ${t.discountCents} >= 0 and ${t.subtotalCents} + ${t.ivaCents} = ${t.totalCents}`,
    ),
  ],
);

/** Copia nombre y precio del producto al momento de vender. */
export const saleItems = sqliteTable(
  "sale_items",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    saleId: integer("sale_id")
      .notNull()
      .references(() => sales.id),
    productId: integer("product_id")
      .notNull()
      .references(() => products.id),
    nameSnapshot: text("name_snapshot").notNull(),
    unitPriceCents: integer("unit_price_cents").notNull(),
    qty: integer("qty").notNull(),
    lineTotalCents: integer("line_total_cents").notNull(),
  },
  (t) => [
    index("sale_items_sale_idx").on(t.saleId),
    check("sale_items_qty_check", sql`${t.qty} > 0`),
    check(
      "sale_items_total_check",
      sql`${t.lineTotalCents} = ${t.unitPriceCents} * ${t.qty}`,
    ),
  ],
);

/** Todos los intentos de pago. Los rechazados quedan con sale_id nulo. */
export const paymentAttempts = sqliteTable(
  "payment_attempts",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    saleId: integer("sale_id").references(() => sales.id),
    userId: integer("user_id").references(() => users.id),
    method: text("method", { enum: PAYMENT_METHODS }).notNull(),
    status: text("status", { enum: PAYMENT_STATUSES }).notNull(),
    amountCents: integer("amount_cents").notNull(),
    tenderedCents: integer("tendered_cents"),
    changeCents: integer("change_cents"),
    reference: text("reference"),
    cardLast4: text("card_last4"),
    reason: text("reason"),
    createdAt: createdAt(),
  },
  (t) => [
    index("payment_attempts_sale_idx").on(t.saleId),
    check("payment_method_check", sql`${t.method} in (${inList(PAYMENT_METHODS)})`),
    check("payment_status_check", sql`${t.status} in (${inList(PAYMENT_STATUSES)})`),
    check(
      "payment_approved_has_sale",
      sql`(${t.status} = 'aprobado' and ${t.saleId} is not null) or (${t.status} = 'rechazado' and ${t.saleId} is null)`,
    ),
  ],
);

export const invoices = sqliteTable(
  "invoices",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    /** Secuencial; se muestra como 001-001-000000123. */
    number: integer("number").notNull(),
    saleId: integer("sale_id")
      .notNull()
      .references(() => sales.id),
    customerId: integer("customer_id")
      .notNull()
      .references(() => customers.id),
    subtotalCents: integer("subtotal_cents").notNull(),
    discountCents: integer("discount_cents").notNull().default(0),
    ivaBps: integer("iva_bps").notNull(),
    ivaCents: integer("iva_cents").notNull(),
    totalCents: integer("total_cents").notNull(),
    paymentMethod: text("payment_method", { enum: PAYMENT_METHODS }).notNull(),
    status: text("status", { enum: SALE_STATUSES }).notNull().default("pagada"),
    voidReason: text("void_reason"),
    voidedAt: integer("voided_at", { mode: "timestamp_ms" }),
    voidedBy: integer("voided_by").references(() => users.id),
    createdAt: createdAt(),
  },
  (t) => [
    uniqueIndex("invoices_number_unique").on(t.number),
    uniqueIndex("invoices_sale_unique").on(t.saleId),
    index("invoices_created_idx").on(t.createdAt),
    check("invoices_status_check", sql`${t.status} in (${inList(SALE_STATUSES)})`),
    check(
      "invoices_void_check",
      sql`(${t.status} = 'pagada' and ${t.voidedAt} is null) or (${t.status} = 'anulada' and ${t.voidedAt} is not null and ${t.voidReason} is not null)`,
    ),
  ],
);

/** Historial de inventario. qty con signo: + entra, - sale. */
export const stockMovements = sqliteTable(
  "stock_movements",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    supplyId: integer("supply_id")
      .notNull()
      .references(() => supplies.id),
    type: text("type", { enum: MOVEMENT_TYPES }).notNull(),
    qty: integer("qty").notNull(),
    saleId: integer("sale_id").references(() => sales.id),
    invoiceId: integer("invoice_id").references(() => invoices.id),
    userId: integer("user_id").references(() => users.id),
    note: text("note"),
    createdAt: createdAt(),
  },
  (t) => [
    index("stock_movements_supply_idx").on(t.supplyId, t.createdAt),
    check("stock_movements_type_check", sql`${t.type} in (${inList(MOVEMENT_TYPES)})`),
    check("stock_movements_qty_check", sql`${t.qty} <> 0`),
  ],
);

/** Contadores atómicos. "invoice" se incrementa dentro de la transacción de venta. */
export const counters = sqliteTable("counters", {
  name: text("name").primaryKey(),
  value: integer("value").notNull().default(0),
});

export const promotions = sqliteTable(
  "promotions",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    title: text("title").notNull(),
    description: text("description").notNull().default(""),
    imageUrl: text("image_url"),
    active: integer("active", { mode: "boolean" }).notNull().default(true),
    startsAt: integer("starts_at", { mode: "timestamp_ms" }),
    endsAt: integer("ends_at", { mode: "timestamp_ms" }),
  },
  (t) => [index("promotions_active_idx").on(t.active)],
);

/**
 * Turnos de caja. Una sola caja para la tienda y como máximo un turno abierto
 * (índice único parcial). Al cerrar se congelan los totales calculados y lo contado.
 */
export const cashSessions = sqliteTable(
  "cash_sessions",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    status: text("status", { enum: CASH_SESSION_STATUSES }).notNull().default("abierta"),
    openedBy: integer("opened_by")
      .notNull()
      .references(() => users.id),
    openedAt: integer("opened_at", { mode: "timestamp_ms" }).notNull(),
    /** Fondo para vueltos con que arranca la caja. */
    openingFloatCents: integer("opening_float_cents").notNull(),
    closedBy: integer("closed_by").references(() => users.id),
    closedAt: integer("closed_at", { mode: "timestamp_ms" }),
    salesCount: integer("sales_count"),
    /** Efectivo neto de ventas (recibido − vueltos). */
    cashSalesCents: integer("cash_sales_cents"),
    cardSalesCents: integer("card_sales_cents"),
    transferSalesCents: integer("transfer_sales_cents"),
    /** Entradas (+) y salidas (−) de efectivo del cajón durante el turno (pagos a proveedores, etc.). */
    drawerMovementsCents: integer("drawer_movements_cents"),
    /** fondo + efectivo neto de ventas + movimientos del cajón. */
    expectedCashCents: integer("expected_cash_cents"),
    countedCashCents: integer("counted_cash_cents"),
    /** contado − esperado: positivo = sobrante, negativo = faltante. */
    differenceCents: integer("difference_cents"),
    note: text("note"),
  },
  (t) => [
    uniqueIndex("cash_sessions_one_open").on(t.status).where(sql`${t.status} = 'abierta'`),
    index("cash_sessions_opened_idx").on(t.openedAt),
    check("cash_sessions_status_check", sql`${t.status} in (${inList(CASH_SESSION_STATUSES)})`),
    check("cash_sessions_float_check", sql`${t.openingFloatCents} >= 0`),
    check(
      "cash_sessions_closed_check",
      sql`(${t.status} = 'abierta' and ${t.closedAt} is null) or (${t.status} = 'cerrada' and ${t.closedAt} is not null and ${t.countedCashCents} >= 0 and ${t.differenceCents} = ${t.countedCashCents} - ${t.expectedCashCents})`,
    ),
  ],
);

/**
 * Estado en cocina de una venta pagada. Una venta sin fila aquí está "recibido":
 * así el checkout no cambia y una venta hecha con código anterior también llega a cocina.
 * La fila se crea al primer avance. No se audita: no mueve dinero ni stock.
 */
export const kitchenOrders = sqliteTable(
  "kitchen_orders",
  {
    saleId: integer("sale_id")
      .primaryKey()
      .references(() => sales.id),
    status: text("status", { enum: KITCHEN_STATUSES }).notNull(),
    startedAt: integer("started_at", { mode: "timestamp_ms" }),
    dispatchedAt: integer("dispatched_at", { mode: "timestamp_ms" }),
    updatedBy: integer("updated_by")
      .notNull()
      .references(() => users.id),
    updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull(),
  },
  (t) => [
    check("kitchen_orders_status_check", sql`${t.status} in (${inList(KITCHEN_STATUSES)})`),
    index("kitchen_orders_status_idx").on(t.status),
  ],
);

/**
 * Programa de puntos: cada fila es un helado gratis entregado a un cliente identificado.
 * Lo acumulado se calcula desde las facturas pagadas; aquí solo se guardan los canjes.
 * No se edita ni se borra (se audita).
 */
export const loyaltyRedemptions = sqliteTable(
  "loyalty_redemptions",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    customerId: integer("customer_id")
      .notNull()
      .references(() => customers.id),
    redeemedBy: integer("redeemed_by")
      .notNull()
      .references(() => users.id),
    /** Meta vigente al canjear, para leer el historial aunque luego cambie. */
    thresholdCents: integer("threshold_cents").notNull(),
    note: text("note"),
    createdAt: createdAt(),
  },
  (t) => [
    index("loyalty_redemptions_customer_idx").on(t.customerId),
    check("loyalty_redemptions_threshold_check", sql`${t.thresholdCents} > 0`),
  ],
);

/**
 * Libro de tesorería: cada fila mueve dinero de una cuenta (efectivo o banco).
 * Monto con signo: + entra, − sale. Saldo = suma. No se edita ni se borra: un error
 * se corrige con una fila "correccion" que revierte la original (reverses_id).
 * Con cash_session_id, un movimiento manual de efectivo pasó por el cajón del turno.
 */
export const ledgerEntries = sqliteTable(
  "ledger_entries",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    account: text("account", { enum: LEDGER_ACCOUNTS }).notNull(),
    kind: text("kind", { enum: LEDGER_KINDS }).notNull(),
    amountCents: integer("amount_cents").notNull(),
    description: text("description").notNull(),
    /** Fecha del hecho (puede ser anterior al registro). */
    occurredAt: integer("occurred_at", { mode: "timestamp_ms" }).notNull(),
    cashSessionId: integer("cash_session_id").references(() => cashSessions.id),
    /** Las dos filas de una transferencia entre cuentas comparten grupo. */
    groupId: text("group_id"),
    reversesId: integer("reverses_id").references((): AnySQLiteColumn => ledgerEntries.id),
    userId: integer("user_id").references(() => users.id),
    createdAt: createdAt(),
  },
  (t) => [
    index("ledger_account_occurred_idx").on(t.account, t.occurredAt),
    index("ledger_occurred_idx").on(t.occurredAt),
    index("ledger_session_idx").on(t.cashSessionId),
    index("ledger_group_idx").on(t.groupId),
    uniqueIndex("ledger_reverses_unique").on(t.reversesId),
    check("ledger_account_check", sql`${t.account} in (${inList(LEDGER_ACCOUNTS)})`),
    check("ledger_kind_check", sql`${t.kind} in (${inList(LEDGER_KINDS)})`),
    check("ledger_amount_check", sql`${t.amountCents} <> 0`),
    check("ledger_reversal_check", sql`(${t.kind} = 'correccion') = (${t.reversesId} is not null)`),
  ],
);

export const AUDIT_OPS = ["INSERT", "UPDATE", "DELETE"] as const;
export type AuditOp = (typeof AUDIT_OPS)[number];

/**
 * Rastro de auditoría. Lo escriben SOLO los triggers de drizzle/0002_audit_triggers.sql;
 * otros triggers impiden editarlo o borrarlo. Tabla STRICT (se agrega a mano en 0001).
 * `origin` = api | seed | consola | sin_contexto (escritura que no pasó por UnitOfWork).
 */
export const auditLog = sqliteTable(
  "audit_log",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    entity: text("entity").notNull(),
    recordId: text("record_id").notNull(),
    op: text("op", { enum: AUDIT_OPS }).notNull(),
    oldValue: text("old_value"),
    newValue: text("new_value"),
    /** ISO 8601 UTC con milisegundos, puesto por la base. */
    at: text("at").notNull().default(sql`(strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))`),
    userId: integer("user_id"),
    userName: text("user_name"),
    role: text("role"),
    ip: text("ip"),
    origin: text("origin").notNull(),
    txId: text("tx_id"),
    reason: text("reason"),
  },
  (t) => [
    index("audit_log_entity_idx").on(t.entity, t.recordId, t.id),
    index("audit_log_user_idx").on(t.userId, t.at),
    index("audit_log_at_idx").on(t.at),
    check("audit_log_op_check", sql`${t.op} in (${inList(AUDIT_OPS)})`),
  ],
);

/**
 * Quién opera en la transacción en curso. Una sola fila (id = 1): DrizzleUnitOfWork la
 * escribe como primera sentencia y la borra antes del commit. Es segura porque Turso
 * serializa las transacciones de escritura (BEGIN IMMEDIATE).
 */
export const auditContext = sqliteTable(
  "audit_context",
  {
    id: integer("id").primaryKey(),
    userId: integer("user_id"),
    userName: text("user_name"),
    role: text("role"),
    ip: text("ip"),
    origin: text("origin").notNull(),
    txId: text("tx_id").notNull(),
    reason: text("reason"),
    /** Milisegundos UTC según el reloj de la base. Los triggers ignoran un contexto de más de 10 s. */
    setAt: integer("set_at").notNull(),
  },
  (t) => [check("audit_context_single_row", sql`${t.id} = 1`)],
);

// Relaciones para consultas con `db.query.*`.
export const categoriesRelations = relations(categories, ({ many }) => ({
  products: many(products),
}));
export const productMediaRelations = relations(productMedia, ({ one }) => ({
  product: one(products, { fields: [productMedia.productId], references: [products.id] }),
}));
export const productsRelations = relations(products, ({ one, many }) => ({
  category: one(categories, { fields: [products.categoryId], references: [categories.id] }),
  recipe: many(recipes),
  media: many(productMedia),
}));
export const suppliesRelations = relations(supplies, ({ many }) => ({
  recipes: many(recipes),
  movements: many(stockMovements),
}));
export const recipesRelations = relations(recipes, ({ one }) => ({
  product: one(products, { fields: [recipes.productId], references: [products.id] }),
  supply: one(supplies, { fields: [recipes.supplyId], references: [supplies.id] }),
}));
export const salesRelations = relations(sales, ({ one, many }) => ({
  user: one(users, { fields: [sales.userId], references: [users.id] }),
  customer: one(customers, { fields: [sales.customerId], references: [customers.id] }),
  items: many(saleItems),
  payments: many(paymentAttempts),
  invoice: one(invoices, { fields: [sales.id], references: [invoices.saleId] }),
}));
export const saleItemsRelations = relations(saleItems, ({ one }) => ({
  sale: one(sales, { fields: [saleItems.saleId], references: [sales.id] }),
  product: one(products, { fields: [saleItems.productId], references: [products.id] }),
}));
export const paymentAttemptsRelations = relations(paymentAttempts, ({ one }) => ({
  sale: one(sales, { fields: [paymentAttempts.saleId], references: [sales.id] }),
}));
export const invoicesRelations = relations(invoices, ({ one }) => ({
  sale: one(sales, { fields: [invoices.saleId], references: [sales.id] }),
  customer: one(customers, { fields: [invoices.customerId], references: [customers.id] }),
}));
export const stockMovementsRelations = relations(stockMovements, ({ one }) => ({
  supply: one(supplies, { fields: [stockMovements.supplyId], references: [supplies.id] }),
  user: one(users, { fields: [stockMovements.userId], references: [users.id] }),
}));
