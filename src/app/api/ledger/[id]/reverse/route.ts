import { NextResponse } from "next/server";
import { requireRole } from "@/server/auth";
import { getContainer } from "@/server/container";
import { api, readJson } from "@/server/http";
import { idParam, ledgerReverseSchema } from "@/server/services/schemas";

type Ctx = { params: Promise<{ id: string }> };

/** Corrige un movimiento manual con una fila inversa (el libro no se edita). 409 si ya fue corregido. Solo admin. */
export const POST = api<Ctx>(async (req, { params }) => {
  const user = await requireRole("admin");
  const id = idParam.parse((await params).id);
  const { reason } = ledgerReverseSchema.parse(await readJson(req));
  const ids = await getContainer().ledger.reverse(id, reason, user.id);
  return NextResponse.json({ ids }, { status: 201 });
});
