import { NextResponse } from "next/server";
import { getCurrentUser, requireRole } from "@/server/auth";
import { getContainer } from "@/server/container";
import { api, readJson } from "@/server/http";
import { categoryKindSchema, productInputSchema } from "@/server/services/schemas";

/**
 * Público y POS: solo activos (?kind=sabor filtra por tipo).
 * Admin con sesión: todos, incluidos inactivos, salvo que pida ?active=1.
 */
export const GET = api(async (req) => {
  const params = new URL(req.url).searchParams;
  const { catalog } = getContainer();
  const kindParam = params.get("kind");
  const kind = kindParam ? categoryKindSchema.parse(kindParam) : undefined;
  const user = params.get("active") === "1" ? null : await getCurrentUser();
  if (user?.role === "admin") {
    const all = await catalog.listAll();
    return NextResponse.json({ products: kind ? all.filter((p) => p.categoryKind === kind) : all });
  }
  return NextResponse.json({ products: await catalog.listActive(kind) });
});

export const POST = api(async (req) => {
  await requireRole("admin");
  const input = productInputSchema.parse(await readJson(req));
  const product = await getContainer().catalog.create(input);
  return NextResponse.json({ product }, { status: 201 });
});
