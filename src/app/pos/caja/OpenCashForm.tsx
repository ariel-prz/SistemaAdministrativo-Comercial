"use client";

import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { Field } from "@/components/ui/Field";
import { ApiError, apiFetch } from "@/lib/api-client";
import { formatUSD, MoneyError, parseToCents } from "@/server/money";
import type { CashSessionJSON } from "./types";

/** Apertura de caja: fondo para vueltos, $100 por defecto y editable. */
export function OpenCashForm({
  defaultFloatCents,
  onOpened,
  compact = false,
}: {
  defaultFloatCents: number;
  onOpened: (session: CashSessionJSON) => void;
  compact?: boolean;
}) {
  const [amount, setAmount] = useState((defaultFloatCents / 100).toFixed(2));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  let cents: number | null = null;
  try {
    cents = parseToCents(amount);
  } catch (e) {
    if (!(e instanceof MoneyError)) throw e;
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (cents === null) return setError("Escribe un monto válido, por ejemplo 100,00");
    setBusy(true);
    setError(null);
    try {
      const r = await apiFetch<{ session: CashSessionJSON | null }>("/api/cash-sessions", {
        method: "POST",
        json: { openingFloatCents: cents },
      });
      if (r.session) onOpened(r.session);
    } catch (err) {
      // Otro usuario la abrió primero: se usa ese turno.
      if (err instanceof ApiError && err.code === "caja_abierta") {
        const cur = await apiFetch<{ session: CashSessionJSON | null }>("/api/cash-sessions/current");
        if (cur.session) return onOpened(cur.session);
      }
      setError(err instanceof ApiError ? err.message : "No se pudo abrir la caja");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="rounded-[var(--radius-card)] bg-white p-6 shadow-suave">
      <h2 className="text-2xl font-semibold">Abrir caja</h2>
      <p className="mt-1 text-cafe-500">
        {compact
          ? "Para vender, primero abre la caja con el efectivo que tienes para dar vueltos."
          : "Cuenta el efectivo con que empiezas el turno para dar vueltos."}
      </p>
      <div className="mt-5 grid gap-4 sm:grid-cols-[1fr_auto] sm:items-end">
        <Field
          label="Fondo de caja (USD)"
          inputMode="decimal"
          autoComplete="off"
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          error={error ?? undefined}
        />
        <Button size="lg" type="submit" disabled={busy || cents === null}>
          {busy ? "Abriendo…" : `Abrir con ${cents !== null ? formatUSD(cents) : "—"}`}
        </Button>
      </div>
      {cents !== null && cents !== defaultFloatCents && (
        <p className="mt-2 text-sm text-cafe-500">El fondo sugerido es {formatUSD(defaultFloatCents)}.</p>
      )}
    </form>
  );
}
