import { NextResponse } from "next/server";
import { requireRole } from "@/server/auth";
import { getContainer } from "@/server/container";
import { api, readJson } from "@/server/http";
import { cashSessionDTO } from "@/server/presenters";
import { openCashSchema } from "@/server/services/schemas";

/** Historial de turnos de caja (solo admin). */
export const GET = api(async () => {
  await requireRole("admin");
  const sessions = await getContainer().cash.listRecent();
  return NextResponse.json({ sessions: sessions.map((s) => cashSessionDTO(s)) });
});

/** Abre la caja. Sin monto, fondo de $100. 409 caja_abierta si ya hay un turno abierto. */
export const POST = api(async (req) => {
  const user = await requireRole("admin", "cajero");
  const input = openCashSchema.parse(await readJson(req));
  const cash = getContainer().cash;
  await cash.open({ userId: user.id, openingFloatCents: input.openingFloatCents });
  const current = await cash.current();
  return NextResponse.json({ session: current ? cashSessionDTO(current.session, current.summary) : null }, { status: 201 });
});
