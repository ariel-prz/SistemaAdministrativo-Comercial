import { NextResponse } from "next/server";
import { requireRole } from "@/server/auth";
import { getContainer } from "@/server/container";
import { api, readJson } from "@/server/http";
import { ivaSchema } from "@/server/services/schemas";

export const GET = api(async () => {
  await requireRole("admin", "cajero");
  const { settings } = getContainer();
  const [iva, business] = await Promise.all([settings.getIvaRate(), settings.getBusiness()]);
  return NextResponse.json({ ivaBps: iva.bps, ivaLabel: iva.label(), business });
});

/** Cambia el IVA: { ivaBps: 1500 }. Las ventas ya hechas conservan su IVA. */
export const PUT = api(async (req) => {
  await requireRole("admin");
  const { ivaBps } = ivaSchema.parse(await readJson(req));
  const iva = await getContainer().settings.setIvaRate(ivaBps);
  return NextResponse.json({ ivaBps: iva.bps, ivaLabel: iva.label() });
});
