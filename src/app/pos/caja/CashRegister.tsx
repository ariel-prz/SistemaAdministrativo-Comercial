"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { Badge } from "@/components/ui/Badge";
import { Button, buttonClass } from "@/components/ui/Button";
import { cn } from "@/components/ui/cn";
import { Field } from "@/components/ui/Field";
import { Textarea } from "@/components/ui/Textarea";
import { ApiError, apiFetch } from "@/lib/api-client";
import { formatUSD, MoneyError, parseToCents } from "@/server/money";
import { OpenCashForm } from "./OpenCashForm";
import { formatDateTime, formatTime, type CashSessionJSON, type CurrentCash } from "./types";

/** Sobrante, faltante o cuadra, con su color. */
export function DifferenceBadge({ cents }: { cents: number }) {
  if (cents === 0) return <Badge tone="ok">Cuadra</Badge>;
  return cents > 0 ? <Badge tone="warn">Sobran {formatUSD(cents)}</Badge> : <Badge tone="danger">Faltan {formatUSD(-cents)}</Badge>;
}

function Row({ label, value, strong, hint }: { label: string; value: string; strong?: boolean; hint?: string }) {
  return (
    <div className={cn("flex items-baseline justify-between gap-4 py-2", strong && "border-t border-cafe-100 pt-3")}>
      <dt className={cn(strong ? "font-semibold text-cafe-900" : "text-cafe-500")}>
        {label}
        {hint && <span className="block text-xs text-cafe-500">{hint}</span>}
      </dt>
      <dd className={cn("tabular-nums", strong ? "font-display text-2xl text-cafe-700" : "font-semibold")}>{value}</dd>
    </div>
  );
}

function Stat({ label, cents }: { label: string; cents: number }) {
  return (
    <div className="rounded-2xl bg-white p-4 shadow-suave">
      <p className="text-sm text-cafe-500">{label}</p>
      <p className="mt-1 font-display text-2xl text-cafe-700 tabular-nums">{formatUSD(cents)}</p>
    </div>
  );
}

export function CashRegister({ isAdmin }: { isAdmin: boolean }) {
  const [current, setCurrent] = useState<CurrentCash | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [closed, setClosed] = useState<CashSessionJSON | null>(null);
  const [history, setHistory] = useState<CashSessionJSON[] | null>(null);

  const load = useCallback(async () => {
    try {
      setCurrent(await apiFetch<CurrentCash>("/api/cash-sessions/current"));
      setLoadError(null);
    } catch (e) {
      setLoadError(e instanceof ApiError ? e.message : "No se pudo cargar la caja");
    }
    if (isAdmin) {
      apiFetch<{ sessions: CashSessionJSON[] }>("/api/cash-sessions")
        .then((r) => setHistory(r.sessions))
        .catch(() => setHistory([]));
    }
  }, [isAdmin]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, [load]);

  const session = current?.session ?? null;

  return (
    <div className="mx-auto max-w-5xl space-y-8">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl font-semibold">Caja</h1>
          <p className="text-cafe-500">Apertura, arqueo y cierre del turno.</p>
        </div>
        {session && (
          <Badge tone="ok" className="text-sm">
            Abierta desde las {formatTime(session.openedAt)}
          </Badge>
        )}
      </header>

      {loadError && (
        <div className="flex items-center justify-between rounded-xl bg-rosa-50 px-4 py-3 text-sm text-rosa-700" role="alert">
          {loadError}
          <Button variant="secondary" onClick={() => void load()}>
            Reintentar
          </Button>
        </div>
      )}

      {current === null && !loadError && <div className="h-64 animate-pulse rounded-[var(--radius-card)] bg-white" />}

      {closed && <ClosedSummary session={closed} onDismiss={() => setClosed(null)} />}

      {current && !session && !closed && (
        <OpenCashForm defaultFloatCents={current.defaultOpeningFloatCents} onOpened={() => void load()} />
      )}

      {session && (
        <OpenSession
          session={session}
          onRefresh={() => void load()}
          onClosed={(s) => {
            setClosed(s);
            void load();
          }}
        />
      )}

      {isAdmin && <History sessions={history} />}
    </div>
  );
}

function OpenSession({
  session,
  onRefresh,
  onClosed,
}: {
  session: CashSessionJSON;
  onRefresh: () => void;
  onClosed: (s: CashSessionJSON) => void;
}) {
  const s = session.summary!;
  const [counted, setCounted] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);

  let countedCents: number | null = null;
  if (counted.trim() !== "") {
    try {
      countedCents = parseToCents(counted);
    } catch (e) {
      if (!(e instanceof MoneyError)) throw e;
    }
  }
  const diff = countedCents !== null ? countedCents - s.expectedCashCents : null;

  async function close(e: React.FormEvent) {
    e.preventDefault();
    if (countedCents === null) return setError("Escribe el efectivo contado, por ejemplo 135,50");
    if (diff !== 0 && !confirming) return setConfirming(true);
    setBusy(true);
    setError(null);
    try {
      const r = await apiFetch<{ session: CashSessionJSON }>("/api/cash-sessions/current/close", {
        method: "POST",
        json: { countedCashCents: countedCents, ...(note.trim() ? { note: note.trim() } : {}) },
      });
      onClosed(r.session);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "No se pudo cerrar la caja");
      setConfirming(false);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_24rem]">
      <section aria-label="Arqueo en vivo" className="space-y-4">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Stat label="Ventas del turno" cents={s.totalSalesCents} />
          <Stat label="Efectivo neto" cents={s.cashNetCents} />
          <Stat label="Tarjeta" cents={s.cardCents} />
          <Stat label="Transferencia" cents={s.transferCents} />
        </div>
        <div className="rounded-[var(--radius-card)] bg-white p-6 shadow-suave">
          <div className="flex items-baseline justify-between">
            <h2 className="text-xl font-semibold">Efectivo en caja</h2>
            <button type="button" onClick={onRefresh} className="text-sm font-semibold text-rosa-600 hover:underline">
              Actualizar
            </button>
          </div>
          <dl className="mt-2">
            <Row label="Fondo inicial" value={formatUSD(session.openingFloatCents)} hint={session.openedByName ? `Abrió ${session.openedByName}` : undefined} />
            <Row label="Recibido en efectivo" value={`+ ${formatUSD(s.cashTenderedCents)}`} />
            <Row label="Vueltos entregados" value={`− ${formatUSD(s.changeGivenCents)}`} />
            {s.drawerMovementsCents !== 0 && (
              <Row
                label={s.drawerMovementsCents < 0 ? "Pagos con efectivo del cajón" : "Ingresos al cajón"}
                value={`${s.drawerMovementsCents < 0 ? "−" : "+"} ${formatUSD(Math.abs(s.drawerMovementsCents))}`}
                hint="Registrados en Contabilidad"
              />
            )}
            <Row label="Debería haber" value={formatUSD(s.expectedCashCents)} strong />
          </dl>
          <p className="mt-3 text-sm text-cafe-500">
            {s.salesCount === 1 ? "1 venta" : `${s.salesCount} ventas`} en este turno. Las facturas anuladas no cuentan. Tarjeta y transferencia no entran al cajón.
          </p>
        </div>
      </section>

      <form onSubmit={close} className="space-y-4 self-start rounded-[var(--radius-card)] bg-white p-6 shadow-suave">
        <h2 className="text-xl font-semibold">Cerrar caja</h2>
        <p className="text-sm text-cafe-500">Cuenta billetes y monedas del cajón, incluido el fondo, y escribe el total.</p>
        <Field
          label="Efectivo contado (USD)"
          inputMode="decimal"
          autoComplete="off"
          placeholder={(s.expectedCashCents / 100).toFixed(2)}
          value={counted}
          onChange={(e) => {
            setCounted(e.target.value);
            setConfirming(false);
          }}
          error={error ?? undefined}
        />
        {diff !== null && (
          <div className="flex items-center justify-between rounded-xl bg-cafe-50 px-4 py-3" aria-live="polite">
            <span className="text-sm text-cafe-700">Diferencia</span>
            <DifferenceBadge cents={diff} />
          </div>
        )}
        <Textarea label="Nota (opcional)" maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Ej.: se pagó al proveedor de hielo con efectivo de caja" />
        {confirming && diff !== null && diff !== 0 && (
          <p className="rounded-xl bg-amarillo-100 px-4 py-3 text-sm text-cafe-900" role="alert">
            El conteo no cuadra ({diff > 0 ? "sobran" : "faltan"} {formatUSD(Math.abs(diff))}). Vuelve a contar o confirma el cierre; la diferencia queda registrada.
          </p>
        )}
        <Button size="lg" type="submit" className="w-full" disabled={busy || countedCents === null}>
          {busy ? "Cerrando…" : confirming ? "Confirmar cierre con diferencia" : "Cerrar caja"}
        </Button>
      </form>
    </div>
  );
}

function ClosedSummary({ session, onDismiss }: { session: CashSessionJSON; onDismiss: () => void }) {
  const c = session.closing!;
  return (
    <section aria-label="Caja cerrada" className="rounded-[var(--radius-card)] bg-white p-6 shadow-suave">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-2xl font-semibold">Caja cerrada</h2>
        <DifferenceBadge cents={c.differenceCents} />
      </div>
      <p className="mt-1 text-cafe-500">
        Turno de {formatDateTime(session.openedAt)} a {session.closedAt ? formatTime(session.closedAt) : "—"} · {c.salesCount === 1 ? "1 venta" : `${c.salesCount} ventas`}
      </p>
      <dl className="mt-4 grid gap-x-8 sm:grid-cols-2">
        <Row label="Fondo inicial" value={formatUSD(session.openingFloatCents)} />
        <Row label="Efectivo neto de ventas" value={formatUSD(c.cashNetCents)} />
        <Row label="Tarjeta" value={formatUSD(c.cardCents)} />
        <Row label="Transferencia" value={formatUSD(c.transferCents)} />
        {c.drawerMovementsCents !== 0 && (
          <Row label="Movimientos del cajón" value={`${c.drawerMovementsCents < 0 ? "−" : "+"} ${formatUSD(Math.abs(c.drawerMovementsCents))}`} />
        )}
        <Row label="Debería haber" value={formatUSD(c.expectedCashCents)} strong />
        <Row label="Contado" value={formatUSD(c.countedCashCents)} strong />
      </dl>
      {session.note && <p className="mt-3 rounded-xl bg-cafe-50 px-4 py-3 text-sm">Nota: {session.note}</p>}
      <div className="mt-5 flex flex-wrap gap-2">
        <Button onClick={onDismiss}>Abrir nueva caja</Button>
        <button type="button" onClick={() => window.print()} className={buttonClass("secondary")}>
          Imprimir
        </button>
        <Link href="/pos" className={buttonClass("ghost")}>
          Ir al punto de venta
        </Link>
      </div>
    </section>
  );
}

function History({ sessions }: { sessions: CashSessionJSON[] | null }) {
  return (
    <section aria-label="Historial de cierres" className="print:hidden">
      <h2 className="text-xl font-semibold">Historial de cierres</h2>
      <div className="mt-3 overflow-x-auto rounded-[var(--radius-card)] bg-white shadow-suave">
        <table className="w-full min-w-[44rem] text-sm">
          <thead className="text-left text-cafe-500">
            <tr className="border-b border-cafe-100">
              <th className="px-4 py-3 font-semibold">Apertura</th>
              <th className="px-4 py-3 font-semibold">Cierre</th>
              <th className="px-4 py-3 text-right font-semibold">Ventas</th>
              <th className="px-4 py-3 text-right font-semibold">Esperado</th>
              <th className="px-4 py-3 text-right font-semibold">Contado</th>
              <th className="px-4 py-3 font-semibold">Resultado</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-cafe-100">
            {sessions === null && (
              <tr>
                <td colSpan={6} className="px-4 py-6 text-center text-cafe-500">
                  Cargando…
                </td>
              </tr>
            )}
            {sessions?.length === 0 && (
              <tr>
                <td colSpan={6} className="px-4 py-6 text-center text-cafe-500">
                  Aún no hay turnos de caja.
                </td>
              </tr>
            )}
            {sessions?.map((h) => (
              <tr key={h.id} className="align-top">
                <td className="px-4 py-3">
                  {formatDateTime(h.openedAt)}
                  <span className="block text-xs text-cafe-500">
                    {h.openedByName ?? "—"} · fondo {formatUSD(h.openingFloatCents)}
                  </span>
                </td>
                <td className="px-4 py-3">
                  {h.closedAt ? formatDateTime(h.closedAt) : <Badge tone="ok">Abierta</Badge>}
                  {h.closedByName && <span className="block text-xs text-cafe-500">{h.closedByName}</span>}
                </td>
                <td className="px-4 py-3 text-right tabular-nums">{h.closing ? formatUSD(h.closing.totalSalesCents) : "—"}</td>
                <td className="px-4 py-3 text-right tabular-nums">{h.closing ? formatUSD(h.closing.expectedCashCents) : "—"}</td>
                <td className="px-4 py-3 text-right tabular-nums">{h.closing ? formatUSD(h.closing.countedCashCents) : "—"}</td>
                <td className="px-4 py-3">
                  {h.closing ? <DifferenceBadge cents={h.closing.differenceCents} /> : "—"}
                  {h.note && <span className="mt-1 block max-w-56 text-xs text-cafe-500">{h.note}</span>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
