import type { PaymentMethod } from "@/db/schema";
import type { Money } from "../Money";
import type { PaymentResult } from "./PaymentResult";

/** Datos que manda el POS según el método elegido. */
export type PaymentInput =
  | { method: "efectivo"; tenderedCents: number }
  | { method: "tarjeta"; cardLast4: string }
  | { method: "transferencia"; reference: string };

/**
 * Estrategia de pago (patrón Strategy). Cada método implementa sus reglas
 * de simulación; el SaleService no sabe cuál está usando.
 */
export abstract class PaymentProcessor<I extends PaymentInput = PaymentInput> {
  abstract readonly method: PaymentMethod;
  abstract process(amount: Money, input: I): PaymentResult;
}
