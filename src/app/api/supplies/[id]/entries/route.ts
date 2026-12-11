import { NextResponse } from "next/server";
import { requireRole } from "@/server/auth";
import { getContainer } from "@/server/container";
import { api, readJson } from "@/server/http";
import { idParam, stockEntrySchema } from "@/server/services/schemas";

type Ctx = { params: Promise<{ id: string }> };

/** Ingreso de mercadería: { qty, note? }. */
export const POST = api<Ctx>(async (req, { params }) => {
  const user = await requireRole("admin");
  const id = idParam.parse((await params).id);
  const { qty, note } = stockEntrySchema.parse(await readJson(req));
  const supply = await getContainer().inventory.registerEntry(id, qty, user.id, note);
  return NextResponse.json({ supply }, { status: 201 });
});
