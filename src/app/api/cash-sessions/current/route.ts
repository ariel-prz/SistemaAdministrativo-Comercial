import { NextResponse } from "next/server";
import { DEFAULT_OPENING_FLOAT_CENTS } from "@/domain";
import { requireRole } from "@/server/auth";
import { getContainer } from "@/server/container";
import { api } from "@/server/http";
import { cashSessionDTO } from "@/server/presenters";

/** Turno abierto con su arqueo en vivo, o session: null si la caja está cerrada. */
export const GET = api(async () => {
  await requireRole("admin", "cajero");
  const current = await getContainer().cash.current();
  return NextResponse.json({
    session: current ? cashSessionDTO(current.session, current.summary) : null,
    defaultOpeningFloatCents: DEFAULT_OPENING_FLOAT_CENTS,
  });
});
