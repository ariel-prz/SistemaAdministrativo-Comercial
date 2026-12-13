/** Capa de dominio: clases puras, sin base de datos ni HTTP. */
export * from "./errors";
export { Money } from "./Money";
export { IvaRate } from "./IvaRate";
export { Product, type ProductProps } from "./Product";
export { Recipe, type Ingredient } from "./Recipe";
export { ProductMedia, type ProductMediaProps } from "./ProductMedia";
export { Slug } from "./Slug";
export { Supply, type SupplyProps } from "./Supply";
export { Promotion, type PromotionProps } from "./Promotion";
export { Cart, MAX_QTY_PER_LINE, type CartLine, type SaleTotals } from "./Cart";
export { Customer, FINAL_CONSUMER_ID } from "./Customer";
export { LocalCalendar, type DayRange } from "./LocalCalendar";
export { Invoice, type InvoiceProps, type VoidCommand } from "./Invoice";
export * from "./payments";
export {
  LedgerEntry,
  MANUAL_KINDS,
  LEDGER_KIND_LABELS,
  LEDGER_ACCOUNT_LABELS,
  type LedgerAccount,
  type LedgerKind,
  type ManualKind,
  type LedgerEntryProps,
  type NewLedgerEntry,
} from "./Ledger";
export {
  CashSession,
  CashSessionAlreadyOpenError,
  CashRegisterClosedError,
  DEFAULT_OPENING_FLOAT_CENTS,
  type CashSessionProps,
  type CashSessionStatus,
  type CashSessionTotals,
  type CashSessionCount,
  type CashSessionClosing,
} from "./CashSession";
export {
  KitchenOrder,
  KitchenStatusConflictError,
  KITCHEN_FLOW,
  KITCHEN_STATUS_LABELS,
  type KitchenStatus,
  type KitchenItem,
  type KitchenOrderProps,
  type OrderTracking,
} from "./KitchenOrder";
export {
  LoyaltyAccount,
  NoRewardAvailableError,
  DEFAULT_LOYALTY_THRESHOLD_CENTS,
  MIN_LOYALTY_THRESHOLD_CENTS,
  MAX_LOYALTY_THRESHOLD_CENTS,
  type LoyaltyAccountProps,
} from "./Loyalty";
