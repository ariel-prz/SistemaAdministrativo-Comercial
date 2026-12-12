import { eq } from "drizzle-orm";
import { paymentAttempts } from "@/db/schema";
import type { PaymentResult } from "@/domain";
import { DrizzleRepository } from "./DrizzleRepository";

export type PaymentAttempt = typeof paymentAttempts.$inferSelect;

export interface PaymentRepository {
  /** Guarda el intento. Los aprobados llevan saleId; los rechazados no. */
  record(result: PaymentResult, ctx: { saleId: number | null; userId: number | null }): Promise<number>;
  findApprovedBySale(saleId: number): Promise<PaymentAttempt | null>;
}

export class DrizzlePaymentRepository extends DrizzleRepository implements PaymentRepository {
  async record(result: PaymentResult, { saleId, userId }: { saleId: number | null; userId: number | null }) {
    const d = result.details;
    const [row] = await this.db
      .insert(paymentAttempts)
      .values({
        saleId,
        userId,
        method: result.method,
        status: result.status,
        amountCents: result.amount.cents,
        tenderedCents: d.tendered?.cents ?? null,
        changeCents: d.change?.cents ?? null,
        reference: d.reference ?? null,
        cardLast4: d.cardLast4 ?? null,
        reason: result.reason,
      })
      .returning({ id: paymentAttempts.id });
    return row.id;
  }

  async findApprovedBySale(saleId: number) {
    const [row] = await this.db.select().from(paymentAttempts).where(eq(paymentAttempts.saleId, saleId));
    return row ?? null;
  }
}
