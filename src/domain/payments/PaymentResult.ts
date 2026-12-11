import type { PaymentMethod, PaymentStatus } from "@/db/schema";
import type { Money } from "../Money";

export type PaymentDetails = {
  tendered?: Money;
  change?: Money;
  reference?: string;
  cardLast4?: string;
};

/** Resultado inmutable de un intento de pago simulado. */
export class PaymentResult {
  private constructor(
    readonly method: PaymentMethod,
    readonly status: PaymentStatus,
    readonly amount: Money,
    readonly details: PaymentDetails,
    readonly reason: string | null,
  ) {}

  static approved(method: PaymentMethod, amount: Money, details: PaymentDetails = {}) {
    return new PaymentResult(method, "aprobado", amount, details, null);
  }

  static rejected(method: PaymentMethod, amount: Money, reason: string, details: PaymentDetails = {}) {
    return new PaymentResult(method, "rechazado", amount, details, reason);
  }

  get isApproved(): boolean {
    return this.status === "aprobado";
  }
}
