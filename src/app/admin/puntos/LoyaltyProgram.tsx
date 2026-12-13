"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { cn } from "@/components/ui/cn";
import { Field } from "@/components/ui/Field";
import { Modal } from "@/components/ui/Modal";
import { ApiError, apiFetch } from "@/lib/api-client";
import { formatDate, formatDateTime } from "@/lib/format";
import { formatUSD, MoneyError, parseToCents } from "@/server/money";

export type LoyaltyAccountDTO = {
  customerId: number;
  idNumber: string;
  name: string;
  spentCents: number;
  invoiceCount: number;
  lastPurchaseAt: string | null;
  thresholdCents: number;
  earned: number;
  redeemed: number;
  available: number;
  progressCents: number;
  remainingCents: number;
};
type Redemption = {
  id: number;
  customerName: string;
  customerIdNumber: string;
  redeemedByName: string;
  thresholdCents: number;
  note: string | null;
  createdAt: string;
};
type Overview = { thresholdCents: number; accounts: LoyaltyAccountDTO[]; redemptions: Redemption[] };

/** `canEdit` (admin): cambia la meta y registra canjes. El cajero solo consulta para avisar al cliente. */
export function LoyaltyProgram({ canEdit }: { canEdit: boolean }) {
  const [data, setData] = useState<Overview | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [onlyAvailable, setOnlyAvailable] = useState(false);
  const [redeeming, setRedeeming] = useState<LoyaltyAccountDTO | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setData(await apiFetch<Overview>("/api/loyalty"));
      setError(null);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "No se pudo cargar el programa de puntos");
    }
  }, []);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, [load]);
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 2600);
    return () => clearTimeout(t);
  }, [toast]);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (data?.accounts ?? []).filter(
      (a) => (!onlyAvailable || a.available > 0) && (!q || a.name.toLowerCase().includes(q) || a.idNumber.includes(q)),
    );
  }, [data, query, onlyAvailable]);

  const stats = useMemo(() => {
    const acc = data?.accounts ?? [];
    return {
      customers: acc.length,
      available: acc.reduce((n, a) => n + a.available, 0),
      redeemed: acc.reduce((n, a) => n + a.redeemed, 0),
    };
  }, [data]);

  return (
    <div className="mx-auto max-w-5xl">
      <h1 className="text-3xl font-semibold">Programa de puntos</h1>
      <p className="mt-1 max-w-2xl text-cafe-500">
        Sin registro ni app: cuenta lo que cada cliente gasta en facturas con su cédula o RUC. Las de Consumidor final y las
        anuladas no suman. Al llegar a la meta, gana un helado gratis.
      </p>

      {error && <p className="mt-6 rounded-xl bg-rosa-50 px-4 py-3 text-sm font-medium text-rosa-700">{error}</p>}

      <div className="mt-6 grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)] lg:items-start">
        {data && !canEdit ? (
          <div className="rounded-[var(--radius-card)] bg-white p-5 shadow-suave">
            <h2 className="font-sans text-lg font-semibold text-cafe-900">Meta del helado gratis</h2>
            <p className="mt-2 font-display text-4xl text-rosa-700">{formatUSD(data.thresholdCents)}</p>
            <p className="mt-1 text-sm text-cafe-500">
              Cada vez que un cliente acumula este monto en facturas con su cédula o RUC, gana un helado. Busca al cliente abajo para
              decirle cuánto le falta.
            </p>
          </div>
        ) : data ? (
          <ThresholdCard
            key={data.thresholdCents}
            thresholdCents={data.thresholdCents}
            onSaved={(c) => {
              setToast(`Meta actualizada: ${formatUSD(c)} = 1 helado gratis`);
              void load();
            }}
          />
        ) : (
          <div className="h-48 animate-pulse rounded-[var(--radius-card)] bg-white shadow-suave" />
        )}
        <div className="grid grid-cols-3 gap-3">
          <Stat label="Clientes con facturas" value={data ? String(stats.customers) : "…"} />
          <Stat label="Helados por entregar" value={data ? String(stats.available) : "…"} accent />
          <Stat label="Helados entregados" value={data ? String(stats.redeemed) : "…"} />
        </div>
      </div>

      <section className="mt-8">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <h2 className="font-sans text-lg font-semibold text-cafe-900">Clientes</h2>
          <div className="flex w-full flex-wrap items-center gap-3 sm:w-auto">
            <label className="flex h-11 cursor-pointer items-center gap-2 rounded-full bg-white px-4 text-sm font-semibold text-cafe-700 ring-1 ring-cafe-100">
              <input type="checkbox" checked={onlyAvailable} onChange={(e) => setOnlyAvailable(e.target.checked)} className="size-4 accent-rosa-600" />
              Con helado disponible
            </label>
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Buscar por nombre o cédula"
              aria-label="Buscar cliente"
              className="h-11 w-full rounded-full sm:w-64 border border-cafe-100 bg-white px-4 text-sm focus:border-rosa-500 focus:outline-none focus:ring-4 focus:ring-rosa-100"
            />
          </div>
        </div>

        {data && visible.length === 0 && (
          <p className="mt-4 rounded-[var(--radius-card)] bg-white px-5 py-8 text-center text-cafe-500 shadow-suave">
            {data.accounts.length === 0
              ? "Todavía no hay facturas con cédula o RUC. Cobra en el punto de venta con los datos del cliente y aparecerá aquí."
              : "Ningún cliente coincide con la búsqueda."}
          </p>
        )}

        <ul className="mt-4 grid gap-3 md:grid-cols-2">
          {visible.map((a) => (
            <AccountCard key={a.customerId} account={a} onRedeem={canEdit ? () => setRedeeming(a) : undefined} />
          ))}
        </ul>
      </section>

      {data && data.redemptions.length > 0 && (
        <section className="mt-8">
          <h2 className="font-sans text-lg font-semibold text-cafe-900">Últimos canjes</h2>
          <ul className="mt-3 divide-y divide-cafe-100 rounded-[var(--radius-card)] bg-white shadow-suave">
            {data.redemptions.map((r) => (
              <li key={r.id} className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 px-5 py-3 text-sm">
                <span className="font-semibold text-cafe-900">
                  🍦 {r.customerName} <span className="font-normal text-cafe-500">· {r.customerIdNumber}</span>
                </span>
                <span className="text-cafe-500">
                  {formatDateTime(r.createdAt)} · entregó {r.redeemedByName}
                  {r.note ? ` · ${r.note}` : ""}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <RedeemModal
        key={redeeming?.customerId ?? "none"}
        account={redeeming}
        onClose={() => setRedeeming(null)}
        onDone={(name) => {
          setRedeeming(null);
          setToast(`Helado gratis registrado para ${name}`);
          void load();
        }}
      />

      <div aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-6 flex justify-center">
        {toast && <p className="animate-[pop_160ms_ease-out] rounded-full bg-cafe-900 px-5 py-3 text-sm font-semibold text-white shadow-xl">{toast}</p>}
      </div>
    </div>
  );
}

function Stat({ label, value, accent }: { label: string; value: string; accent?: boolean }) {
  return (
    <div className={cn("flex min-h-32 flex-col justify-between rounded-[var(--radius-card)] p-4 shadow-suave", accent ? "bg-rosa-600 text-white" : "bg-white")}>
      <p className={cn("text-sm leading-tight", accent ? "text-white/90" : "text-cafe-500")}>{label}</p>
      <p className="mt-2 font-display text-4xl tabular-nums">{value}</p>
    </div>
  );
}

function ThresholdCard({ thresholdCents, onSaved }: { thresholdCents: number; onSaved: (cents: number) => void }) {
  const [text, setText] = useState((thresholdCents / 100).toFixed(2));
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  let cents: number | null = null;
  try {
    cents = parseToCents(text);
  } catch (e) {
    if (!(e instanceof MoneyError)) throw e;
  }
  const valid = cents !== null && cents >= 100 && cents <= 100_000;
  const dirty = valid && cents !== thresholdCents;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!valid) return setError("Escribe un monto entre 1,00 y 1000,00");
    setSaving(true);
    setError(null);
    try {
      const r = await apiFetch<{ thresholdCents: number }>("/api/loyalty/threshold", { method: "PUT", json: { thresholdCents: cents } });
      onSaved(r.thresholdCents);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "No se pudo guardar");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={submit} noValidate className="rounded-[var(--radius-card)] bg-white p-5 shadow-suave">
      <h2 className="font-sans text-lg font-semibold text-cafe-900">Meta del helado gratis</h2>
      <p className="text-sm text-cafe-500">Cada vez que un cliente acumula este monto en facturas (IVA incluido), gana un helado.</p>
      <div className="mt-4 flex items-end gap-3">
        <div className="flex-1">
          <Field
            label="Meta (USD)"
            value={text}
            onChange={(e) => {
              setText(e.target.value);
              setError(null);
            }}
            inputMode="decimal"
            error={error ?? (text && !valid ? "Entre 1,00 y 1000,00" : undefined)}
          />
        </div>
        <Button type="submit" disabled={!dirty || saving}>
          {saving ? "Guardando…" : "Guardar"}
        </Button>
      </div>
      {!dirty && <p className="mt-2 text-sm text-cafe-500">Vigente: {formatUSD(thresholdCents)} = 1 helado gratis</p>}
    </form>
  );
}

function AccountCard({ account: a, onRedeem }: { account: LoyaltyAccountDTO; onRedeem?: () => void }) {
  const pct = Math.round((a.progressCents / a.thresholdCents) * 100);
  return (
    <li className={cn("rounded-[var(--radius-card)] bg-white p-5 shadow-suave", a.available > 0 && "ring-2 ring-amarillo-400")}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate font-semibold text-cafe-900">{a.name}</p>
          <p className="text-sm text-cafe-500 tabular-nums">
            {a.idNumber} · {a.invoiceCount} {a.invoiceCount === 1 ? "factura" : "facturas"}
            {a.lastPurchaseAt ? ` · última ${formatDate(a.lastPurchaseAt)}` : ""}
          </p>
        </div>
        {a.available > 0 ? (
          <Badge tone="warn" className="shrink-0 whitespace-nowrap">🍦 {a.available} {a.available === 1 ? "disponible" : "disponibles"}</Badge>
        ) : (
          <Badge className="shrink-0 whitespace-nowrap">{a.redeemed} {a.redeemed === 1 ? "canjeado" : "canjeados"}</Badge>
        )}
      </div>

      <dl className="mt-4 flex justify-between text-sm tabular-nums">
        <div>
          <dt className="text-cafe-500">Gastado</dt>
          <dd className="font-semibold text-cafe-900">{formatUSD(a.spentCents)}</dd>
        </div>
        <div className="text-right">
          <dt className="text-cafe-500">Próximo helado</dt>
          <dd className="font-semibold text-cafe-900">le faltan {formatUSD(a.remainingCents)}</dd>
        </div>
      </dl>
      <div
        role="progressbar"
        aria-label={`Avance hacia el próximo helado de ${a.name}`}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={pct}
        className="mt-2 h-3 overflow-hidden rounded-full bg-cafe-50"
      >
        <div className="h-full rounded-full bg-rosa-600 transition-[width] duration-500" style={{ width: `${pct}%` }} />
      </div>
      <p className="mt-1 text-xs text-cafe-500 tabular-nums">
        {formatUSD(a.progressCents)} de {formatUSD(a.thresholdCents)} · ganados {a.earned}, canjeados {a.redeemed}
      </p>

      {a.available > 0 &&
        (onRedeem ? (
          <Button className="mt-4 w-full" onClick={onRedeem}>
            Canjear helado gratis
          </Button>
        ) : (
          <p className="mt-4 rounded-xl bg-amarillo-100 px-4 py-3 text-sm font-semibold text-cafe-900">
            Tiene helado gratis. El administrador registra la entrega.
          </p>
        ))}
    </li>
  );
}

function RedeemModal({
  account,
  onClose,
  onDone,
}: {
  account: LoyaltyAccountDTO | null;
  onClose: () => void;
  onDone: (name: string) => void;
}) {
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function confirm(e: React.FormEvent) {
    e.preventDefault();
    if (!account) return;
    setBusy(true);
    setError(null);
    try {
      await apiFetch("/api/loyalty/redemptions", { method: "POST", json: { customerId: account.customerId, note: note.trim() || null } });
      onDone(account.name);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "No se pudo registrar el canje");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal open={account !== null} onClose={onClose} title="Canjear helado gratis">
      {account && (
        <form onSubmit={confirm} className="space-y-4">
          <p className="text-cafe-700">
            Entrega un helado gratis a <strong>{account.name}</strong> ({account.idNumber}). Tiene {account.available}{" "}
            {account.available === 1 ? "disponible" : "disponibles"}.
          </p>
          <Field label="Nota (opcional)" value={note} onChange={(e) => setNote(e.target.value)} maxLength={200} placeholder="Ej.: Copa Rosinelda" />
          {error && <p className="rounded-xl bg-rosa-50 px-4 py-3 text-sm font-medium text-rosa-700">{error}</p>}
          <div className="flex justify-end gap-3">
            <Button type="button" variant="ghost" onClick={onClose} disabled={busy}>
              Cancelar
            </Button>
            <Button type="submit" disabled={busy}>
              {busy ? "Registrando…" : "Confirmar entrega"}
            </Button>
          </div>
        </form>
      )}
    </Modal>
  );
}
