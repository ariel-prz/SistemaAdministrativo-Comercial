import { NextResponse } from "next/server";
import { requireRole } from "@/server/auth";
import { getContainer } from "@/server/container";
import { api, readJson } from "@/server/http";
import { ledgerEntryDTO } from "@/server/presenters";
import { ledgerMovementSchema, ledgerQuerySchema } from "@/server/services/schemas";

/** Contabilidad: saldos actuales de efectivo y banco, movimientos y totales del período. Solo admin. */
export const GET = api(async (req) => {
  await requireRole("admin");
  const filter = ledgerQuerySchema.parse(Object.fromEntries(new URL(req.url).searchParams));
  const { balances, entries, totals } = await getContainer().ledger.overview(filter);
  return NextResponse.json({
    balances: { efectivoCents: balances.efectivo, bancoCents: balances.banco, totalCents: balances.efectivo + balances.banco },
    entries: entries.map(ledgerEntryDTO),
    totals,
  });
});

/** Registra un pago, impuesto, ingreso, saldo inicial o transferencia entre cuentas. Solo admin. */
export const POST = api(async (req) => {
  const user = await requireRole("admin");
  const input = ledgerMovementSchema.parse(await readJson(req));
  const ids = await getContainer().ledger.record({ ...input, userId: user.id });
  return NextResponse.json({ ids }, { status: 201 });
});
