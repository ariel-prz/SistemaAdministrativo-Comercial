"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { cn } from "@/components/ui/cn";
import { Field } from "@/components/ui/Field";
import { Modal } from "@/components/ui/Modal";
import { Segmented } from "@/components/ui/Segmented";
import { Select } from "@/components/ui/Select";
import { ApiError, apiFetch } from "@/lib/api-client";
import { formatUSD, MoneyError, parseToCents } from "@/server/money";

type Account = "efectivo" | "banco";
type Kind = "saldo_inicial" | "ventas" | "diferencia_caja" | "pago_proveedor" | "impuesto" | "ingreso_adicional" | "transferencia" | "correccion";

type Entry = {
  id: number;
  account: Account;
  kind: Kind;
  amountCents: number;
  description: string;
  occurredAt: string;
  cashSessionId: number | null;
  reversesId: number | null;
  reversedById: number | null;
  reversible: boolean;
  userName: string | null;
};
type Overview = {
  balances: { efectivoCents: number; bancoCents: number; totalCents: number };
  entries: Entry[];
  totals: { account: Account; kind: Kind; cents: number }[];
};

const KIND_LABEL: Record<Kind, string> = {
  saldo_inicial: "Saldo inicial",
  ventas: "Ventas",
  diferencia_caja: "Diferencia de caja",
  pago_proveedor: "Pago a proveedor",
  impuesto: "Impuesto",
  ingreso_adicional: "Ingreso adicional",
  transferencia: "Transferencia",
  correccion: "Corrección",
};
const ACCOUNT_LABEL: Record<Account, string> = { efectivo: "Efectivo", banco: "Banco" };

const TZ = "America/Guayaquil";
const OFFSET_MS = -5 * 60 * 60 * 1000;
const DAY = 24 * 60 * 60 * 1000;
const dateFmt = new Intl.DateTimeFormat("es-EC", { timeZone: TZ, day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" });
/** Hoy en Ecuador como YYYY-MM-DD. */
const todayLocal = () => new Date(Date.now() + OFFSET_MS).toISOString().slice(0, 10);

type Period = "hoy" | "semana" | "mes" | "todo";
const PERIODS = [
  { id: "hoy", label: "Hoy" },
  { id: "semana", label: "7 días" },
  { id: "mes", label: "Este mes" },
  { id: "todo", label: "Todo" },
] as const;

function range(p: Period): { from?: string } {
  const startToday = Math.floor((Date.now() + OFFSET_MS) / DAY) * DAY - OFFSET_MS;
  if (p === "hoy") return { from: new Date(startToday).toISOString() };
  if (p === "semana") return { from: new Date(startToday - 6 * DAY).toISOString() };
  if (p === "mes") {
    const local = new Date(Date.now() + OFFSET_MS);
    return { from: new Date(Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), 1) - OFFSET_MS).toISOString() };
  }
  return {};
}

const signed = (c: number) => (c > 0 ? `+ ${formatUSD(c)}` : c < 0 ? `− ${formatUSD(-c)}` : formatUSD(0));
const money = (c: number) => (c < 0 ? `− ${formatUSD(-c)}` : formatUSD(c));

function BalanceCard({ label, cents, hint, accent }: { label: string; cents: number; hint: string; accent?: boolean }) {
  return (
    <div className={cn("rounded-[var(--radius-card)] p-5 shadow-suave", accent ? "bg-cafe-700 text-white" : "bg-white")}>
      <p className={cn("text-sm", accent ? "text-white/80" : "text-cafe-500")}>{label}</p>
      <p className={cn("mt-1 font-display text-3xl tabular-nums", !accent && (cents < 0 ? "text-rojo-500" : "text-cafe-700"))}>{money(cents)}</p>
      <p className={cn("mt-1 text-xs", accent ? "text-white/70" : "text-cafe-500")}>{hint}</p>
    </div>
  );
}

export function Accounting() {
  const [period, setPeriod] = useState<Period>("mes");
  const [account, setAccount] = useState<Account | "todas">("todas");
  const [data, setData] = useState<Overview | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [reversing, setReversing] = useState<Entry | null>(null);

  const load = useCallback(async () => {
    const q = new URLSearchParams({ ...range(period), ...(account !== "todas" ? { account } : {}) });
    try {
      setData(await apiFetch<Overview>(`/api/ledger?${q}`));
      setError(null);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "No se pudo cargar la contabilidad");
    }
  }, [period, account]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, [load]);

  // Resumen del período por tipo (sin transferencias: solo mueven plata entre cuentas propias).
  const summary = useMemo(() => {
    const by = new Map<Kind, number>();
    for (const t of data?.totals ?? []) {
      if (account !== "todas" && t.account !== account) continue;
      if (t.kind === "transferencia") continue;
      by.set(t.kind, (by.get(t.kind) ?? 0) + t.cents);
    }
    const rows = (["ventas", "ingreso_adicional", "pago_proveedor", "impuesto", "diferencia_caja", "correccion", "saldo_inicial"] as Kind[])
      .filter((k) => by.has(k))
      .map((k) => ({ kind: k, cents: by.get(k)! }));
    const net = rows.filter((r) => r.kind !== "saldo_inicial").reduce((a, r) => a + r.cents, 0);
    return { rows, net };
  }, [data, account]);

  return (
    <div className="mx-auto max-w-6xl space-y-8">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl font-semibold">Contabilidad</h1>
          <p className="text-cafe-500">Cuánto dinero hay en efectivo y en el banco, y por qué.</p>
        </div>
        <Button size="lg" onClick={() => setFormOpen(true)}>
          Registrar movimiento
        </Button>
      </header>

      {error && (
        <div className="flex items-center justify-between rounded-xl bg-rosa-50 px-4 py-3 text-sm text-rosa-700" role="alert">
          {error}
          <Button variant="secondary" onClick={() => void load()}>
            Reintentar
          </Button>
        </div>
      )}

      <section aria-label="Saldos actuales" className="grid gap-4 sm:grid-cols-3">
        {data ? (
          <>
            <BalanceCard label="Efectivo" cents={data.balances.efectivoCents} hint="Incluye el fondo de caja para vueltos" />
            <BalanceCard label="Banco" cents={data.balances.bancoCents} hint="Tarjeta, transferencias y depósitos" />
            <BalanceCard label="Total disponible" cents={data.balances.totalCents} hint="Saldo actual, sin importar el período" accent />
          </>
        ) : (
          Array.from({ length: 3 }, (_, i) => <div key={i} className="h-32 animate-pulse rounded-[var(--radius-card)] bg-white" />)
        )}
      </section>

      <div className="flex flex-wrap items-center gap-3">
        <Segmented label="Período" options={PERIODS} value={period} onChange={setPeriod} />
        <Segmented
          label="Cuenta"
          options={[
            { id: "todas", label: "Todas" },
            { id: "efectivo", label: "Efectivo" },
            { id: "banco", label: "Banco" },
          ]}
          value={account}
          onChange={setAccount}
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-[20rem_minmax(0,1fr)]">
        <section aria-label="Resumen del período" className="self-start rounded-[var(--radius-card)] bg-white p-5 shadow-suave">
          <h2 className="text-lg font-semibold">Resumen del período</h2>
          {summary.rows.length === 0 ? (
            <p className="mt-3 text-sm text-cafe-500">Sin movimientos en este período.</p>
          ) : (
            <dl className="mt-3 divide-y divide-cafe-100 text-sm">
              {summary.rows.map((r) => (
                <div key={r.kind} className="flex justify-between py-2">
                  <dt className="text-cafe-500">{KIND_LABEL[r.kind]}</dt>
                  <dd className={cn("font-semibold tabular-nums", r.cents < 0 && "text-rojo-500")}>{signed(r.cents)}</dd>
                </div>
              ))}
              <div className="flex justify-between pt-3">
                <dt className="font-semibold">Resultado del período</dt>
                <dd className={cn("font-display text-xl tabular-nums", summary.net < 0 ? "text-rojo-500" : "text-cafe-700")}>{signed(summary.net)}</dd>
              </div>
            </dl>
          )}
          <p className="mt-3 text-xs text-cafe-500">Las ventas entran solas al cerrar cada caja. Los depósitos entre cuentas no cambian el total.</p>
        </section>

        <section aria-label="Movimientos" className="overflow-x-auto rounded-[var(--radius-card)] bg-white shadow-suave">
          <table className="w-full min-w-[42rem] text-sm">
            <thead className="text-left text-cafe-500">
              <tr className="border-b border-cafe-100">
                <th className="px-4 py-3 font-semibold">Fecha</th>
                <th className="px-4 py-3 font-semibold">Movimiento</th>
                <th className="px-4 py-3 font-semibold">Cuenta</th>
                <th className="px-4 py-3 text-right font-semibold">Monto</th>
                <th className="px-4 py-3" />
              </tr>
            </thead>
            <tbody className="divide-y divide-cafe-100">
              {data?.entries.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-4 py-8 text-center text-cafe-500">
                    No hay movimientos en este período.
                  </td>
                </tr>
              )}
              {data?.entries.map((e) => (
                <tr key={e.id} className={cn("align-top", e.reversedById !== null && "text-cafe-500")}>
                  <td className="px-4 py-3 whitespace-nowrap">{dateFmt.format(new Date(e.occurredAt))}</td>
                  <td className="px-4 py-3">
                    <span className="font-semibold">{KIND_LABEL[e.kind]}</span>
                    {e.reversedById !== null && <Badge className="ml-2">Corregido</Badge>}
                    {e.cashSessionId !== null && e.kind !== "ventas" && e.kind !== "diferencia_caja" && <Badge className="ml-2">Del cajón</Badge>}
                    <span className={cn("block", e.reversedById !== null && "line-through")}>{e.description}</span>
                    {e.userName && <span className="block text-xs text-cafe-500">{e.userName}</span>}
                  </td>
                  <td className="px-4 py-3">{ACCOUNT_LABEL[e.account]}</td>
                  <td className={cn("px-4 py-3 text-right font-semibold whitespace-nowrap tabular-nums", e.amountCents < 0 ? "text-rojo-500" : "text-emerald-700")}>
                    {signed(e.amountCents)}
                  </td>
                  <td className="px-4 py-3 text-right">
                    {e.reversible && (
                      <button type="button" onClick={() => setReversing(e)} className="text-sm font-semibold text-rosa-600 hover:underline">
                        Corregir
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      </div>

      <Modal open={formOpen} onClose={() => setFormOpen(false)} title="Registrar movimiento">
        <MovementForm
          onDone={() => {
            setFormOpen(false);
            void load();
          }}
        />
      </Modal>
      <Modal open={reversing !== null} onClose={() => setReversing(null)} title="Corregir movimiento">
        {reversing && (
          <ReverseForm
            entry={reversing}
            onDone={() => {
              setReversing(null);
              void load();
            }}
          />
        )}
      </Modal>
    </div>
  );
}

type FormKind = "pago_proveedor" | "impuesto" | "ingreso_adicional" | "transferencia" | "saldo_inicial";
const FORM_KINDS: { id: FormKind; label: string }[] = [
  { id: "pago_proveedor", label: "Pago a proveedor (salida)" },
  { id: "impuesto", label: "Pago de impuestos (salida)" },
  { id: "ingreso_adicional", label: "Ingreso adicional (entrada)" },
  { id: "transferencia", label: "Depósito o retiro entre efectivo y banco" },
  { id: "saldo_inicial", label: "Saldo inicial de una cuenta" },
];

function MovementForm({ onDone }: { onDone: () => void }) {
  const [kind, setKind] = useState<FormKind>("pago_proveedor");
  const [account, setAccount] = useState<Account>("efectivo");
  const [amount, setAmount] = useState("");
  const [description, setDescription] = useState("");
  const [date, setDate] = useState(todayLocal());
  const [fromDrawer, setFromDrawer] = useState(false);
  const [cashOpen, setCashOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fields, setFields] = useState<Record<string, string>>({});

  useEffect(() => {
    apiFetch<{ session: unknown }>("/api/cash-sessions/current")
      .then((r) => setCashOpen(r.session !== null))
      .catch(() => setCashOpen(false));
  }, []);

  let cents: number | null = null;
  try {
    cents = amount.trim() ? parseToCents(amount) : null;
  } catch (e) {
    if (!(e instanceof MoneyError)) throw e;
  }
  const isTransfer = kind === "transferencia";
  const touchesCash = isTransfer || account === "efectivo";
  const canDrawer = cashOpen && touchesCash && kind !== "saldo_inicial" && date === todayLocal();

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!cents) return setFields({ amountCents: "Escribe un monto mayor que cero" });
    setBusy(true);
    setError(null);
    setFields({});
    const base = { amountCents: cents, description, date, ...(canDrawer && fromDrawer ? { fromDrawer: true } : {}) };
    try {
      await apiFetch("/api/ledger", {
        method: "POST",
        json: isTransfer ? { kind, from: account, ...base } : { kind, account, ...base },
      });
      onDone();
    } catch (err) {
      if (err instanceof ApiError) {
        setFields(err.fields);
        setError(err.message);
      } else setError("No se pudo registrar");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <Select label="Tipo" value={kind} onChange={(e) => setKind(e.target.value as FormKind)}>
        {FORM_KINDS.map((k) => (
          <option key={k.id} value={k.id}>
            {k.label}
          </option>
        ))}
      </Select>
      <div className="space-y-1.5">
        <p className="text-sm font-semibold text-cafe-700">{isTransfer ? "Sale de" : "Cuenta"}</p>
        <Segmented
          label={isTransfer ? "Sale de" : "Cuenta"}
          options={[
            { id: "efectivo", label: isTransfer ? "Efectivo → Banco" : "Efectivo" },
            { id: "banco", label: isTransfer ? "Banco → Efectivo" : "Banco" },
          ]}
          value={account}
          onChange={setAccount}
        />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Monto (USD)" inputMode="decimal" autoComplete="off" value={amount} onChange={(e) => setAmount(e.target.value)} error={fields.amountCents} />
        <Field label="Fecha" type="date" max={todayLocal()} value={date} onChange={(e) => setDate(e.target.value)} error={fields.date} />
      </div>
      <Field
        label="Descripción"
        maxLength={200}
        placeholder={isTransfer ? "Ej.: depósito en Banco Pichincha" : kind === "impuesto" ? "Ej.: IVA de noviembre (SRI)" : "Ej.: Lácteos del Norte, factura 001-123"}
        value={description}
        onChange={(e) => setDescription(e.target.value)}
        error={fields.description}
      />
      {canDrawer && (
        <label className="flex items-start gap-3 rounded-xl bg-cafe-50 px-4 py-3 text-sm">
          <input type="checkbox" className="mt-0.5 size-5 accent-rosa-600" checked={fromDrawer} onChange={(e) => setFromDrawer(e.target.checked)} />
          <span>
            <span className="font-semibold">El dinero {kind === "ingreso_adicional" || (isTransfer && account === "banco") ? "entra al" : "sale del"} cajón de la caja abierta</span>
            <span className="block text-cafe-500">Así el cierre de caja lo descuenta y no aparece como faltante.</span>
          </span>
        </label>
      )}
      {error && (
        <p className="rounded-xl bg-rosa-50 px-4 py-3 text-sm text-rosa-700" role="alert">
          {error}
        </p>
      )}
      <Button size="lg" type="submit" className="w-full" disabled={busy}>
        {busy ? "Guardando…" : "Registrar"}
      </Button>
    </form>
  );
}

function ReverseForm({ entry, onDone }: { entry: Entry; onDone: () => void }) {
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await apiFetch(`/api/ledger/${entry.id}/reverse`, { method: "POST", json: { reason } });
      onDone();
    } catch (err) {
      setError(err instanceof ApiError ? (err.fields.reason ?? err.message) : "No se pudo corregir");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <p className="text-sm text-cafe-700">
        Se agrega un movimiento inverso de <strong>{signed(-entry.amountCents)}</strong> en {ACCOUNT_LABEL[entry.account]}
        {entry.kind === "transferencia" ? " y su pareja en la otra cuenta" : ""}. El original queda en el libro, tachado.
      </p>
      <Field label="Motivo" value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Ej.: monto mal digitado" maxLength={150} error={error ?? undefined} />
      <Button size="lg" type="submit" className="w-full" disabled={busy || reason.trim().length < 5}>
        {busy ? "Corrigiendo…" : "Registrar corrección"}
      </Button>
    </form>
  );
}
