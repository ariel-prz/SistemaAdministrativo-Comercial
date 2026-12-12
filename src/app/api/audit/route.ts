import { NextResponse } from "next/server";
import { requireRole } from "@/server/auth";
import { getContainer } from "@/server/container";
import { api } from "@/server/http";
import { auditQuerySchema } from "@/server/services/schemas";

/** Rastro de auditoría con filtros. Solo admin: incluye datos de clientes. */
export const GET = api(async (req) => {
  await requireRole("admin");
  const filter = auditQuerySchema.parse(Object.fromEntries(new URL(req.url).searchParams));
  const entries = await getContainer().audit.list(filter);
  return NextResponse.json({ entries, nextBeforeId: entries.length === (filter.limit ?? 100) ? entries.at(-1)?.id ?? null : null });
});
