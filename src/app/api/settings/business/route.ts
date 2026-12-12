import { NextResponse } from "next/server";
import { requireRole } from "@/server/auth";
import { getContainer } from "@/server/container";
import { api, readJson } from "@/server/http";
import { businessSchema } from "@/server/services/schemas";

/** Datos del local para la factura: nombre, lema, dirección y RUC. */
export const PUT = api(async (req) => {
  await requireRole("admin");
  const input = businessSchema.parse(await readJson(req));
  const business = await getContainer().settings.setBusiness(input);
  return NextResponse.json({ business });
});
