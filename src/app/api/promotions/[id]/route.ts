import { NextResponse } from "next/server";
import { requireRole } from "@/server/auth";
import { getContainer } from "@/server/container";
import { api, readJson } from "@/server/http";
import { idParam } from "@/server/services/schemas";
import { promotionPatchSchema } from "@/server/services/promotionSchemas";

type Ctx = { params: Promise<{ id: string }> };

export const PATCH = api<Ctx>(async (req, ctx) => {
  await requireRole("admin");
  const id = idParam.parse((await ctx.params).id);
  const input = promotionPatchSchema.parse(await readJson(req));
  const promotion = await getContainer().promotions.update(id, input);
  return NextResponse.json({ promotion });
});

export const DELETE = api<Ctx>(async (_req, ctx) => {
  await requireRole("admin");
  const id = idParam.parse((await ctx.params).id);
  await getContainer().promotions.remove(id);
  return new NextResponse(null, { status: 204 });
});
