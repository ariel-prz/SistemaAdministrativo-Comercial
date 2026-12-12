import { NextResponse } from "next/server";
import { requireRole } from "@/server/auth";
import { getContainer } from "@/server/container";
import { api, readJson } from "@/server/http";
import { idParam, productPriceSchema } from "@/server/services/schemas";

type Ctx = { params: Promise<{ id: string }> };

/**
 * Cambiar solo el precio (con IVA incluido). Lo pueden hacer admin y cajero;
 * el resto del producto (nombre, foto, estado, receta) sigue siendo solo de admin.
 */
export const PATCH = api<Ctx>(async (req, { params }) => {
  await requireRole("admin", "cajero");
  const id = idParam.parse((await params).id);
  const { priceCents } = productPriceSchema.parse(await readJson(req));
  return NextResponse.json({ product: await getContainer().catalog.update(id, { priceCents }) });
});
