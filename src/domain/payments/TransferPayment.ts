import type { Money } from "../Money";
import { PaymentProcessor, type PaymentInput } from "./PaymentProcessor";
import { PaymentResult } from "./PaymentResult";

type TransferInput = Extract<PaymentInput, { method: "transferencia" }>;

/** Transferencia: se aprueba solo con una referencia numérica de al menos 6 dígitos. */
export class TransferPayment extends PaymentProcessor<TransferInput> {
  readonly method = "transferencia" as const;
  static readonly MIN_REFERENCE_DIGITS = 6;

  process(amount: Money, input: TransferInput): PaymentResult {
    const reference = input.reference.trim();
    const ok = new RegExp(`^\\d{${TransferPayment.MIN_REFERENCE_DIGITS},}$`).test(reference);
    if (!ok) {
      return PaymentResult.rejected(
        this.method,
        amount,
        `La referencia debe tener al menos ${TransferPayment.MIN_REFERENCE_DIGITS} dígitos`,
        { reference: reference || undefined },
      );
    }
    return PaymentResult.approved(this.method, amount, { reference });
  }
}
