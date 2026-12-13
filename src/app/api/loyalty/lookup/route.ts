import { NextResponse } from "next/server";
import { requireRole } from "@/server/auth";
import { getContainer } from "@/server/container";
import { api } from "@/server/http";
import { idNumberParam } from "@/server/services/schemas";

/** Para la caja: ?idNumber=... devuelve el avance del cliente hacia su helado gratis, o null. */
export const GET = api(async (req) => {
  await requireRole("admin", "cajero");
  const idNumber = idNumberParam.parse(new URL(req.url).searchParams.get("idNumber") ?? "");
  const account = await getContainer().loyalty.lookup(idNumber);
  return NextResponse.json({ account: account?.toJSON() ?? null });
});
