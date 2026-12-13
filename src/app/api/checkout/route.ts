import { NextResponse } from "next/server";
import { requireRole } from "@/server/auth";
import { getContainer } from "@/server/container";
import { api, readJson } from "@/server/http";
import { assertCanDiscount } from "@/server/policies";
import { receiptDTO } from "@/server/presenters";
import { checkoutSchema } from "@/server/services/schemas";

/**
 * Venta atómica. Errores: 402 payment_rejected (details.attemptId),
 * 409 insufficient_stock (details.shortages), 400 validation_error.
 */
export const POST = api(async (req) => {
  const user = await requireRole("admin", "cajero");
  const input = checkoutSchema.parse(await readJson(req));
  assertCanDiscount(user.role, input.discountCents);
  const app = getContainer();
  const receipt = await app.sales.checkout({ ...input, userId: user.id });
  // Turno y código del QR de seguimiento: lectura aparte, la venta ya quedó registrada.
  const ticket = await app.kitchen.ticket(receipt.saleId);
  return NextResponse.json({ ...receiptDTO(receipt), ticket }, { status: 201 });
});
