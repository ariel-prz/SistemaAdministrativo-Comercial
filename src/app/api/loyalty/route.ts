import { NextResponse } from "next/server";
import { requireRole } from "@/server/auth";
import { getContainer } from "@/server/container";
import { api } from "@/server/http";

/** Programa de puntos (admin y cajero, solo lectura): meta, clientes con lo gastado y su avance, y últimos canjes. */
export const GET = api(async () => {
  await requireRole("admin", "cajero");
  const { thresholdCents, accounts, redemptions } = await getContainer().loyalty.overview();
  return NextResponse.json({
    thresholdCents,
    accounts: accounts.map((a) => a.toJSON()),
    redemptions: redemptions.map((r) => ({ ...r, createdAt: r.createdAt.toISOString() })),
  });
});
