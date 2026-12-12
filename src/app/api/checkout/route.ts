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
  const receipt = await getContainer().sales.checkout({ ...input, userId: user.id });
  return NextResponse.json(receiptDTO(receipt), { status: 201 });
});
