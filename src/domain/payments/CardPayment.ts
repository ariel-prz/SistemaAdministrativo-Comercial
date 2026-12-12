import { ValidationError } from "../errors";
import type { Money } from "../Money";
import { PaymentProcessor, type PaymentInput } from "./PaymentProcessor";
import { PaymentResult } from "./PaymentResult";

type CardInput = Extract<PaymentInput, { method: "tarjeta" }>;

/** Tarjeta simulada: se rechaza si los últimos 4 dígitos son 0000. Nunca se pide el número completo. */
export class CardPayment extends PaymentProcessor<CardInput> {
  readonly method = "tarjeta" as const;
  static readonly DECLINED_LAST4 = "0000";

  process(amount: Money, input: CardInput): PaymentResult {
    if (!/^\d{4}$/.test(input.cardLast4)) {
      throw new ValidationError("Ingresa los últimos 4 dígitos de la tarjeta");
    }
    const details = { cardLast4: input.cardLast4 };
    if (input.cardLast4 === CardPayment.DECLINED_LAST4) {
      return PaymentResult.rejected(this.method, amount, "Tarjeta rechazada por el emisor (simulado)", details);
    }
    return PaymentResult.approved(this.method, amount, details);
  }
}
