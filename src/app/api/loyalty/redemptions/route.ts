import { NextResponse } from "next/server";
import { requireRole } from "@/server/auth";
import { getContainer } from "@/server/container";
import { api, readJson } from "@/server/http";
import { loyaltyRedeemSchema } from "@/server/services/schemas";

/** Registra la entrega de un helado gratis. 409 sin_premio si el cliente no tiene uno disponible. */
export const POST = api(async (req) => {
  const user = await requireRole("admin");
  const { customerId, note } = loyaltyRedeemSchema.parse(await readJson(req));
  const account = await getContainer().loyalty.redeem({ customerId, note, userId: user.id });
  return NextResponse.json({ account: account.toJSON() }, { status: 201 });
});
