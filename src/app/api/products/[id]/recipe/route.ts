import { NextResponse } from "next/server";
import { requireRole } from "@/server/auth";
import { getContainer } from "@/server/container";
import { api, readJson } from "@/server/http";
import { idParam, recipeSchema } from "@/server/services/schemas";

type Ctx = { params: Promise<{ id: string }> };

export const GET = api<Ctx>(async (_req, { params }) => {
  await requireRole("admin");
  const id = idParam.parse((await params).id);
  const recipe = await getContainer().catalog.getRecipe(id);
  return NextResponse.json({ productId: id, items: recipe.ingredients });
});

/** Reemplaza la receta completa: { items: [{ supplyId, qty }] }. */
export const PUT = api<Ctx>(async (req, { params }) => {
  await requireRole("admin");
  const id = idParam.parse((await params).id);
  const { items } = recipeSchema.parse(await readJson(req));
  const recipe = await getContainer().catalog.setRecipe(id, items);
  return NextResponse.json({ productId: id, items: recipe.ingredients });
});
