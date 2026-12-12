import { NextResponse } from "next/server";
import { requireRole } from "@/server/auth";
import { getContainer } from "@/server/container";
import { api, readJson } from "@/server/http";
import { cashSessionDTO } from "@/server/presenters";
import { closeCashSchema } from "@/server/services/schemas";

/** Cierra el turno abierto con el efectivo contado. 409 caja_cerrada si no hay turno abierto. */
export const POST = api(async (req) => {
  const user = await requireRole("admin", "cajero");
  const input = closeCashSchema.parse(await readJson(req));
  const session = await getContainer().cash.close({ userId: user.id, ...input });
  return NextResponse.json({ session: cashSessionDTO(session) });
});
