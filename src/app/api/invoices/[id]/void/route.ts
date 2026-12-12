import { NextResponse } from "next/server";
import { requireRole } from "@/server/auth";
import { getContainer } from "@/server/container";
import { api, readJson } from "@/server/http";
import { idParam, voidInvoiceSchema } from "@/server/services/schemas";

type Ctx = { params: Promise<{ id: string }> };

/** Solo admin. Devuelve el stock; 409 si ya estaba anulada. */
export const POST = api<Ctx>(async (req, { params }) => {
  const user = await requireRole("admin");
  const id = idParam.parse((await params).id);
  const { reason } = voidInvoiceSchema.parse(await readJson(req));
  const invoice = await getContainer().invoices.void(id, reason, user.id);
  return NextResponse.json({ invoice: invoice.toJSON() });
});
