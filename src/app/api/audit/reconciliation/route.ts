import { NextResponse } from "next/server";
import { requireRole } from "@/server/auth";
import { getContainer } from "@/server/container";
import { api } from "@/server/http";

/** Cuadre: ventas pagadas cuyo pago aprobado no suma el total. Lo normal es una lista vacía. */
export const GET = api(async () => {
  await requireRole("admin");
  return NextResponse.json({ gaps: await getContainer().audit.reconciliation() });
});
