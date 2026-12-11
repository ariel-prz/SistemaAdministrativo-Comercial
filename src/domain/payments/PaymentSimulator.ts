import type { PaymentMethod } from "@/db/schema";
import { ValidationError } from "../errors";
import type { Money } from "../Money";
import { CardPayment } from "./CardPayment";
import { CashPayment } from "./CashPayment";
import type { PaymentInput, PaymentProcessor } from "./PaymentProcessor";
import type { PaymentResult } from "./PaymentResult";
import { TransferPayment } from "./TransferPayment";

/**
 * Elige la estrategia según el método. Para agregar un método nuevo
 * (ej. DeUna) basta con una subclase de PaymentProcessor y registrarla aquí.
 */
export class PaymentSimulator {
  private readonly processors = new Map<PaymentMethod, PaymentProcessor>();

  constructor(processors: PaymentProcessor[] = [new CashPayment(), new CardPayment(), new TransferPayment()]) {
    for (const p of processors) this.processors.set(p.method, p);
  }

  process(amount: Money, input: PaymentInput): PaymentResult {
    const processor = this.processors.get(input.method);
    if (!processor) throw new ValidationError(`Método de pago no soportado: ${input.method}`);
    return processor.process(amount, input);
  }
}
