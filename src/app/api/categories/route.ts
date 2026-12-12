import { NextResponse } from "next/server";
import { requireRole } from "@/server/auth";
import { getContainer } from "@/server/container";
import { api, readJson } from "@/server/http";
import { categoryInputSchema } from "@/server/services/schemas";

export const GET = api(async () => {
  return NextResponse.json({ categories: await getContainer().catalog.listCategories() });
});

/** Crear categoría (admin). kind decide el comportamiento: sabor y topping entran en "Arma tu helado". */
export const POST = api(async (req) => {
  await requireRole("admin");
  const input = categoryInputSchema.parse(await readJson(req));
  return NextResponse.json({ category: await getContainer().catalog.createCategory(input) }, { status: 201 });
});
