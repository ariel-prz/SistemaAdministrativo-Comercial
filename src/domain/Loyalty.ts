import { ConflictError, ValidationError } from "./errors";

/** Meta por defecto: cada USD 20 gastados en facturas con datos = un helado gratis. */
export const DEFAULT_LOYALTY_THRESHOLD_CENTS = 2000;
/** Límites de la meta configurable (USD 1 a USD 1 000). */
export const MIN_LOYALTY_THRESHOLD_CENTS = 100;
export const MAX_LOYALTY_THRESHOLD_CENTS = 100_000;

export type LoyaltyAccountProps = {
  customerId: number;
  idNumber: string;
  name: string;
  /** Suma de facturas pagadas (no anuladas) del cliente, IVA incluido. */
  spentCents: number;
  invoiceCount: number;
  redeemed: number;
  lastPurchaseAt: Date | null;
};

/** El cliente no tiene helados gratis disponibles para canjear. */
export class NoRewardAvailableError extends ConflictError {
  override readonly code = "sin_premio";
  constructor(readonly remainingCents: number) {
    super("Este cliente todavía no tiene un helado gratis disponible");
  }
  override get details() {
    return { remainingCents: this.remainingCents };
  }
}

/**
 * Cuenta de puntos de un cliente identificado. No hay saldo guardado: todo se
 * deriva de lo gastado y de los canjes, así anular una factura descuenta sola.
 */
export class LoyaltyAccount {
  constructor(
    readonly props: LoyaltyAccountProps,
    readonly thresholdCents: number,
  ) {
    LoyaltyAccount.assertThreshold(thresholdCents);
  }

  static assertThreshold(cents: number) {
    if (!Number.isInteger(cents) || cents < MIN_LOYALTY_THRESHOLD_CENTS || cents > MAX_LOYALTY_THRESHOLD_CENTS) {
      throw new ValidationError("La meta debe estar entre USD 1,00 y USD 1 000,00");
    }
  }

  /** Helados ganados en total con la meta vigente. */
  get earned(): number {
    return Math.floor(this.props.spentCents / this.thresholdCents);
  }

  /** Helados que puede canjear ahora. Nunca negativo (p. ej. si se subió la meta o se anuló una factura). */
  get available(): number {
    return Math.max(0, this.earned - this.props.redeemed);
  }

  /** Lo acumulado hacia el próximo helado. */
  get progressCents(): number {
    return this.props.spentCents % this.thresholdCents;
  }

  /** Cuánto le falta gastar para ganar el próximo helado. */
  get remainingCents(): number {
    return this.thresholdCents - this.progressCents;
  }

  /** Avance hacia el próximo helado, de 0 a 1. */
  get progress(): number {
    return this.progressCents / this.thresholdCents;
  }

  assertCanRedeem() {
    if (this.available < 1) throw new NoRewardAvailableError(this.remainingCents);
  }

  toJSON() {
    const p = this.props;
    return {
      customerId: p.customerId,
      idNumber: p.idNumber,
      name: p.name,
      spentCents: p.spentCents,
      invoiceCount: p.invoiceCount,
      lastPurchaseAt: p.lastPurchaseAt?.toISOString() ?? null,
      thresholdCents: this.thresholdCents,
      earned: this.earned,
      redeemed: p.redeemed,
      available: this.available,
      progressCents: this.progressCents,
      remainingCents: this.remainingCents,
    };
  }
}
