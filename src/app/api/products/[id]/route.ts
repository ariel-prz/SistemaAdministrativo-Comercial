import { NextResponse } from "next/server";
import { NotFoundError } from "@/domain";
import { getCurrentUser, requireRole } from "@/server/auth";
import { getContainer } from "@/server/container";
import { api, readJson } from "@/server/http";
import { idParam, productPatchSchema } from "@/server/services/schemas";

type Ctx = { params: Promise<{ id: string }> };

export const GET = api<Ctx>(async (_req, { params }) => {
  const id = idParam.parse((await params).id);
  const product = await getContainer().catalog.get(id);
  // Un producto desactivado no existe para el público ni para el POS.
  if (!product.active && (await getCurrentUser())?.role !== "admin") throw new NotFoundError("Producto", id);
  return NextResponse.json({ product });
});

/** Editar o desactivar ({ active: false }). Los productos nunca se borran. */
export const PATCH = api<Ctx>(async (req, { params }) => {
  await requireRole("admin");
  const id = idParam.parse((await params).id);
  const input = productPatchSchema.parse(await readJson(req));
  return NextResponse.json({ product: await getContainer().catalog.update(id, input) });
});
