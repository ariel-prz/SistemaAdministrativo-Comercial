import { NextResponse } from "next/server";
import { requireRole } from "@/server/auth";
import { getContainer } from "@/server/container";
import { api, readJson } from "@/server/http";
import { idParam, kitchenAdvanceSchema } from "@/server/services/schemas";

type Ctx = { params: Promise<{ id: string }> };

/** Avanza el pedido un paso: recibido → en preparación → despachado. 409 si otra pantalla ya lo movió. */
export const POST = api<Ctx>(async (req, { params }) => {
  const user = await requireRole("admin", "cajero");
  const saleId = idParam.parse((await params).id);
  const { from } = kitchenAdvanceSchema.parse(await readJson(req));
  const status = await getContainer().kitchen.advance({ saleId, from, userId: user.id });
  return NextResponse.json({ saleId, status });
});
