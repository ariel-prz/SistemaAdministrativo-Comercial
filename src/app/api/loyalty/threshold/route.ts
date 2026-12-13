import { NextResponse } from "next/server";
import { requireRole } from "@/server/auth";
import { getContainer } from "@/server/container";
import { api, readJson } from "@/server/http";
import { loyaltyThresholdSchema } from "@/server/services/schemas";

/** Cambia la meta del helado gratis: { thresholdCents: 2000 }. Recalcula el avance de todos. */
export const PUT = api(async (req) => {
  await requireRole("admin");
  const { thresholdCents } = loyaltyThresholdSchema.parse(await readJson(req));
  return NextResponse.json({ thresholdCents: await getContainer().loyalty.setThreshold(thresholdCents) });
});
