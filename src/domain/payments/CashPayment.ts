import { Money } from "../Money";
import { PaymentProcessor, type PaymentInput } from "./PaymentProcessor";
import { PaymentResult } from "./PaymentResult";

type CashInput = Extract<PaymentInput, { method: "efectivo" }>;

/** Efectivo: lo recibido debe cubrir el total; se calcula el vuelto. */
export class CashPayment extends PaymentProcessor<CashInput> {
  readonly method = "efectivo" as const;

  process(amount: Money, input: CashInput): PaymentResult {
    const tendered = Money.of(input.tenderedCents);
    if (tendered.lessThan(amount)) {
      return PaymentResult.rejected(this.method, amount, "El monto recibido no cubre el total", { tendered });
    }
    return PaymentResult.approved(this.method, amount, { tendered, change: tendered.subtract(amount) });
  }
}
