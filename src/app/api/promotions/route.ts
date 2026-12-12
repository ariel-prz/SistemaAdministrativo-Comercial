import { NextResponse } from "next/server";
import { requireRole } from "@/server/auth";
import { getContainer } from "@/server/container";
import { api, readJson } from "@/server/http";
import { promotionInputSchema } from "@/server/services/promotionSchemas";

/** Público: solo las vigentes. Con ?all=1 (solo admin) devuelve todas. */
export const GET = api(async (req) => {
  const { promotions } = getContainer();
  if (new URL(req.url).searchParams.get("all") === "1") {
    await requireRole("admin");
    return NextResponse.json({ promotions: await promotions.listAll() });
  }
  return NextResponse.json({ promotions: await promotions.listCurrent() });
});

export const POST = api(async (req) => {
  await requireRole("admin");
  const input = promotionInputSchema.parse(await readJson(req));
  const promotion = await getContainer().promotions.create(input);
  return NextResponse.json({ promotion }, { status: 201 });
});
