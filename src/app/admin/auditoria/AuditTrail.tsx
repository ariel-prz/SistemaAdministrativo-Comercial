"use client";

import { useCallback, useEffect, useState } from "react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Segmented } from "@/components/ui/Segmented";
import { Switch } from "@/components/ui/Switch";
import { LocalCalendar } from "@/domain/LocalCalendar";
import { ApiError, apiFetch } from "@/lib/api-client";
import { formatDate, formatTime } from "@/lib/format";
import { formatUSD } from "@/server/money";
import { changes, ENTITY_LABEL, FIELD_LABEL, OP_LABEL } from "./audit-format";

type Entry = {
  id: number;
  entity: string;
  recordId: string;
  op: keyof typeof OP_LABEL;
  oldValue: Record<string, unknown> | null;
  newValue: Record<string, unknown> | null;
  at: string;
  userName: string | null;
  role: string | null;
  ip: string | null;
  origin: string;
  reason: string | null;
};
type Gap = { saleId: number; totalCents: number; paidCents: number };

const ENTITIES = [
  { id: "", label: "Todo" },
  { id: "products", label: "Productos" },
  { id: "invoices", label: "Facturas" },
  { id: "sales", label: "Ventas" },
  { id: "supplies", label: "Inventario" },
  { id: "settings", label: "Ajustes" },
] as const;
const RANGES = [
  { id: "hoy", label: "Hoy", days: 1 },
  { id: "7d", label: "7 días", days: 7 },
  { id: "30d", label: "30 días", days: 30 },
] as const;
const PAGE = 100;

const ORIGIN_LABEL: Record<string, string> = { seed: "Carga inicial", consola: "Consola", sin_contexto: "Sin usuario" };

export function AuditTrail() {
  const [entity, setEntity] = useState<(typeof ENTITIES)[number]["id"]>("");
  const [range, setRange] = useState<(typeof RANGES)[number]["id"]>("7d");
  const [onlyReason, setOnlyReason] = useState(false);
  const [rows, setRows] = useState<Entry[] | null>(null);
  const [nextBeforeId, setNextBeforeId] = useState<number | null>(null);
  const [gaps, setGaps] = useState<Gap[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const fetchPage = useCallback(
    async (beforeId?: number) => {
      const params = new URLSearchParams({ limit: String(PAGE) });
      const r = LocalCalendar.ecuador().lastDays(new Date(), RANGES.find((x) => x.id === range)!.days);
      params.set("from", r.from.toISOString());
      params.set("to", r.to.toISOString());
      if (entity) params.set("entity", entity);
      if (onlyReason) params.set("withReason", "1");
      if (beforeId) params.set("beforeId", String(beforeId));
      return apiFetch<{ entries: Entry[]; nextBeforeId: number | null }>(`/api/audit?${params}`);
    },
    [entity, range, onlyReason],
  );

  const load = useCallback(async () => {
    setRows(null);
    try {
      const [page, rec] = await Promise.all([fetchPage(), apiFetch<{ gaps: Gap[] }>("/api/audit/reconciliation")]);
      setRows(page.entries);
      setNextBeforeId(page.nextBeforeId);
      setGaps(rec.gaps);
      setError(null);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "No se pudo cargar la auditoría");
      setRows([]);
    }
  }, [fetchPage]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, [load]);

  async function more() {
    if (!nextBeforeId) return;
    try {
      const page = await fetchPage(nextBeforeId);
      setRows((prev) => [...(prev ?? []), ...page.entries]);
      setNextBeforeId(page.nextBeforeId);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "No se pudo cargar más");
    }
  }

  return (
    <section>
      <div>
        <h1 className="text-3xl font-semibold">Auditoría</h1>
        <p className="mt-1 text-cafe-500">Quién cambió qué, cuándo y desde dónde. Nadie puede editar ni borrar este registro.</p>
      </div>

      {gaps && (
        <div
          className={
            gaps.length === 0
              ? "mt-6 rounded-xl bg-emerald-50 px-4 py-3 text-sm text-emerald-800"
              : "mt-6 rounded-xl bg-rosa-50 px-4 py-3 text-sm text-rosa-700"
          }
        >
          {gaps.length === 0
            ? "Cuadre al día: cada venta pagada tiene un pago aprobado por el mismo total."
            : `Cuadre con diferencias en ${gaps.length} venta(s): ${gaps
                .slice(0, 5)
                .map((g) => `#${g.saleId} (total ${formatUSD(g.totalCents)}, pagado ${formatUSD(g.paidCents)})`)
                .join(", ")}`}
        </div>
      )}

      <div className="mt-6 flex flex-col gap-3 lg:flex-row lg:flex-wrap lg:items-center">
        <div className="-mx-4 overflow-x-auto px-4 lg:mx-0 lg:px-0">
          <Segmented options={ENTITIES} value={entity} onChange={setEntity} label="Qué" />
        </div>
        <Segmented options={RANGES} value={range} onChange={setRange} label="Periodo" />
        <label className="flex items-center gap-2 text-sm font-semibold text-cafe-700">
          <Switch checked={onlyReason} onChange={setOnlyReason} label="Solo con motivo" />
          Solo anulaciones y ajustes con motivo
        </label>
      </div>

      {error && (
        <div className="mt-6 flex items-center justify-between rounded-xl bg-rosa-50 px-4 py-3 text-sm text-rosa-700">
          {error}
          <Button variant="secondary" onClick={() => void load()}>
            Reintentar
          </Button>
        </div>
      )}

      <ol className="mt-6 divide-y divide-cafe-100 overflow-hidden rounded-[var(--radius-card)] bg-white shadow-suave">
        {rows === null &&
          Array.from({ length: 6 }, (_, i) => (
            <li key={i} className="px-5 py-4">
              <div className="h-5 animate-pulse rounded bg-cafe-50" />
            </li>
          ))}
        {rows !== null && rows.length === 0 && !error && (
          <li className="px-5 py-12 text-center text-cafe-500">No hay cambios en este periodo.</li>
        )}
        {rows?.map((r) => {
          const list = changes(r.oldValue, r.newValue);
          return (
            <li key={r.id} className="grid gap-2 px-5 py-4 md:grid-cols-[11rem_1fr]">
              <div className="text-sm text-cafe-500">
                <div className="font-semibold text-cafe-900">
                  {formatDate(r.at)} · {formatTime(r.at)}
                </div>
                {r.userName ? (
                  <div>
                    {r.userName}
                    {r.role && <span className="text-xs"> · {r.role}</span>}
                  </div>
                ) : (
                  <Badge tone={r.origin === "sin_contexto" ? "warn" : "neutral"}>{ORIGIN_LABEL[r.origin] ?? r.origin}</Badge>
                )}
                {r.ip && <div className="text-xs">IP {r.ip}</div>}
              </div>
              <div className="text-sm">
                <p>
                  <span className="font-semibold">{OP_LABEL[r.op]}</span> {ENTITY_LABEL[r.entity]?.toLowerCase() ?? r.entity}{" "}
                  <span className="text-cafe-500">#{r.recordId}</span>
                  {typeof r.newValue?.name === "string" && <span> · {r.newValue.name}</span>}
                </p>
                {list.length > 0 && (
                  <ul className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-cafe-700">
                    {list.slice(0, 6).map((c) => (
                      <li key={c.field}>
                        <span className="text-cafe-500">{FIELD_LABEL[c.field] ?? c.field}:</span>{" "}
                        {c.from !== null && r.op === "UPDATE" && <span className="line-through decoration-rosa-400">{c.from}</span>}
                        {c.from !== null && r.op === "UPDATE" && " → "}
                        <span className="font-semibold">{r.op === "DELETE" ? c.from : c.to}</span>
                      </li>
                    ))}
                  </ul>
                )}
                {r.reason && <p className="mt-1 text-rosa-700">Motivo: {r.reason}</p>}
              </div>
            </li>
          );
        })}
      </ol>

      {nextBeforeId && (
        <div className="mt-4 flex justify-center">
          <Button variant="secondary" onClick={() => void more()}>
            Ver más
          </Button>
        </div>
      )}
    </section>
  );
}
