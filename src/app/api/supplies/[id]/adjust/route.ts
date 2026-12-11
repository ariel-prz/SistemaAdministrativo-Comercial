import { NextResponse } from "next/server";
import { requireRole } from "@/server/auth";
import { getContainer } from "@/server/container";
import { api, readJson } from "@/server/http";
import { idParam, stockAdjustSchema } from "@/server/services/schemas";

type Ctx = { params: Promise<{ id: string }> };

/** Ajuste manual con motivo: { delta: -250, note: "Merma" }. */
export const POST = api<Ctx>(async (req, { params }) => {
  const user = await requireRole("admin");
  const id = idParam.parse((await params).id);
  const { delta, note } = stockAdjustSchema.parse(await readJson(req));
  return NextResponse.json({ supply: await getContainer().inventory.adjust(id, delta, user.id, note) });
});
