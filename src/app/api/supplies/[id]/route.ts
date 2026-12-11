import { NextResponse } from "next/server";
import { requireRole } from "@/server/auth";
import { getContainer } from "@/server/container";
import { api, readJson } from "@/server/http";
import { idParam, supplyPatchSchema } from "@/server/services/schemas";

type Ctx = { params: Promise<{ id: string }> };

/** Insumo con su historial de movimientos. */
export const GET = api<Ctx>(async (_req, { params }) => {
  await requireRole("admin", "cajero");
  const id = idParam.parse((await params).id);
  const { inventory } = getContainer();
  const [supply, movements] = await Promise.all([inventory.get(id), inventory.history(id)]);
  return NextResponse.json({ supply, movements });
});

export const PATCH = api<Ctx>(async (req, { params }) => {
  await requireRole("admin");
  const id = idParam.parse((await params).id);
  const input = supplyPatchSchema.parse(await readJson(req));
  return NextResponse.json({ supply: await getContainer().inventory.update(id, input) });
});
