import { NextResponse } from "next/server";
import { requireRole } from "@/server/auth";
import { getContainer } from "@/server/container";
import { api, readJson } from "@/server/http";
import { linesDTO, totalsDTO } from "@/server/presenters";
import { checkoutSchema } from "@/server/services/schemas";
import { assertCanDiscount } from "@/server/policies";

const quoteSchema = checkoutSchema.pick({ items: true, discountCents: true });

/** Totales calculados por el servidor sin escribir nada. Para el resumen del POS. */
export const POST = api(async (req) => {
  const user = await requireRole("admin", "cajero");
  const { items, discountCents } = quoteSchema.parse(await readJson(req));
  assertCanDiscount(user.role, discountCents);
  const { cart, totals } = await getContainer().sales.quote(items, discountCents);
  return NextResponse.json({ lines: linesDTO(cart.items()), totals: totalsDTO(totals) });
});
