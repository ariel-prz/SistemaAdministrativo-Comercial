import { NextResponse } from "next/server";
import { requireRole } from "@/server/auth";
import { getContainer } from "@/server/container";
import { api, readJson } from "@/server/http";
import { supplyInputSchema } from "@/server/services/schemas";

/** Cajero y admin consultan; ?low=1 solo los que están en o bajo el mínimo. */
export const GET = api(async (req) => {
  await requireRole("admin", "cajero");
  const { inventory } = getContainer();
  const low = new URL(req.url).searchParams.get("low") === "1";
  return NextResponse.json({ supplies: low ? await inventory.lowStock() : await inventory.list() });
});

export const POST = api(async (req) => {
  const user = await requireRole("admin");
  const input = supplyInputSchema.parse(await readJson(req));
  const supply = await getContainer().inventory.create(input, user.id);
  return NextResponse.json({ supply }, { status: 201 });
});
