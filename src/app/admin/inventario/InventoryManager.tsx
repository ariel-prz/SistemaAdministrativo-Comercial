"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { cn } from "@/components/ui/cn";
import { Modal } from "@/components/ui/Modal";
import { Segmented } from "@/components/ui/Segmented";
import { ApiError, apiFetch } from "@/lib/api-client";
import { formatDateTime, formatQty, formatSignedQty, MOVEMENT_LABEL } from "@/lib/format";
import { AdjustForm, EntryForm, SupplyForm } from "./StockForms";
import type { Movement, SupplyRow } from "./types";

type Dialog = { type: "entry" | "adjust" | "history"; supply: SupplyRow } | { type: "new" } | null;

export function InventoryManager({ canEdit }: { canEdit: boolean }) {
  const [rows, setRows] = useState<SupplyRow[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [view, setView] = useState<"todos" | "bajos">("todos");
  const [query, setQuery] = useState("");
  const [dialog, setDialog] = useState<Dialog>(null);
  const [toast, setToast] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const { supplies } = await apiFetch<{ supplies: SupplyRow[] }>("/api/supplies");
      setRows(supplies);
      setError(null);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "No se pudo cargar el inventario");
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, [load]);
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 2500);
    return () => clearTimeout(t);
  }, [toast]);

  const lowCount = rows?.filter((r) => r.active && r.low).length ?? 0;
  const visible = useMemo(() => {
    const q = query.trim().toLocaleLowerCase("es");
    return (rows ?? [])
      .filter((r) => (view === "bajos" ? r.low : true) && (!q || r.name.toLocaleLowerCase("es").includes(q)))
      .sort((a, b) => Number(b.low) - Number(a.low) || a.name.localeCompare(b.name, "es"));
  }, [rows, view, query]);

  function done(s: SupplyRow, msg: string) {
    setRows((list) => {
      const l = list ?? [];
      return l.some((x) => x.id === s.id) ? l.map((x) => (x.id === s.id ? s : x)) : [...l, s];
    });
    setDialog(null);
    setToast(msg);
  }

  return (
    <section>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-semibold">Inventario</h1>
          <p className="mt-1 text-cafe-500">
            {rows ? `${rows.length} insumos` : "Cargando…"}
            {!canEdit && " · modo consulta"}
          </p>
        </div>
        {canEdit && <Button onClick={() => setDialog({ type: "new" })}>+ Nuevo insumo</Button>}
      </div>

      {lowCount > 0 && (
        <button
          type="button"
          onClick={() => setView("bajos")}
          className="mt-6 flex w-full items-center gap-4 rounded-[var(--radius-card)] bg-amarillo-100 px-5 py-4 text-left ring-1 ring-amarillo-400 transition hover:bg-amarillo-400/40"
        >
          <span className="grid size-10 shrink-0 place-items-center rounded-full bg-amarillo-400 font-bold text-cafe-900" aria-hidden="true">
            !
          </span>
          <span>
            <span className="block font-semibold text-cafe-900">
              {lowCount === 1 ? "1 insumo está" : `${lowCount} insumos están`} en o bajo el mínimo
            </span>
            <span className="text-sm text-cafe-700">Reponer pronto para no frenar ventas. Toca para ver solo esos.</span>
          </span>
        </button>
      )}

      <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center">
        <Segmented
          label="Filtro"
          value={view}
          onChange={setView}
          options={[
            { id: "todos", label: "Todos" },
            { id: "bajos", label: `Bajo mínimo (${lowCount})` },
          ]}
        />
        <input
          type="search"
          placeholder="Buscar insumo"
          aria-label="Buscar insumo"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className="h-11 rounded-full border border-cafe-100 bg-white px-4 text-base focus:border-rosa-500 focus:outline-none sm:ml-auto sm:w-64"
        />
      </div>

      {error && (
        <div className="mt-6 flex items-center justify-between rounded-xl bg-rosa-50 px-4 py-3 text-sm text-rosa-700">
          {error}
          <Button variant="secondary" onClick={() => void load()}>
            Reintentar
          </Button>
        </div>
      )}

      <ul className="mt-6 grid gap-3 md:grid-cols-2 2xl:grid-cols-3">
        {rows === null && !error && Array.from({ length: 6 }, (_, i) => <li key={i} className="h-36 animate-pulse rounded-[var(--radius-card)] bg-white" />)}
        {rows !== null && visible.length === 0 && (
          <li className="col-span-full rounded-[var(--radius-card)] border border-dashed border-cafe-100 bg-white p-10 text-center text-cafe-500">
            {view === "bajos" ? "Ningún insumo está bajo el mínimo." : "No hay insumos con ese nombre."}
          </li>
        )}
        {visible.map((s) => {
          // La barra muestra el stock contra 3 veces el mínimo: llena = holgado.
          const ref = Math.max(s.minQty * 3, 1);
          const pct = Math.min(100, Math.round((s.stockQty / ref) * 100));
          const minPct = Math.min(100, Math.round((s.minQty / ref) * 100));
          return (
            <li key={s.id} className={cn("rounded-[var(--radius-card)] bg-white p-5 shadow-suave", !s.active && "opacity-60")}>
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <h2 className="truncate font-sans text-lg font-semibold text-cafe-900">{s.name}</h2>
                  <p className="text-sm text-cafe-500">Mínimo {formatQty(s.minQty, s.unit)}</p>
                </div>
                {s.low ? <Badge tone="warn">Bajo mínimo</Badge> : <Badge tone="ok">OK</Badge>}
              </div>
              <p className="mt-3 font-display text-2xl text-cafe-700 tabular-nums">{formatQty(s.stockQty, s.unit)}</p>
              <div className="relative mt-2 h-2 rounded-full bg-cafe-50" role="img" aria-label={`Stock al ${pct} % de la referencia`}>
                <div className={cn("h-2 rounded-full", s.low ? "bg-amarillo-500" : "bg-rosa-500")} style={{ width: `${pct}%` }} />
                <div className="absolute top-[-3px] h-3.5 w-0.5 bg-cafe-700" style={{ left: `${minPct}%` }} title="Mínimo" />
              </div>
              <div className="mt-4 flex flex-wrap justify-end gap-1">
                <Button variant="ghost" onClick={() => setDialog({ type: "history", supply: s })}>
                  Historial
                </Button>
                {canEdit && (
                  <>
                    <Button variant="ghost" onClick={() => setDialog({ type: "adjust", supply: s })}>
                      Ajustar
                    </Button>
                    <Button variant="secondary" onClick={() => setDialog({ type: "entry", supply: s })}>
                      + Ingreso
                    </Button>
                  </>
                )}
              </div>
            </li>
          );
        })}
      </ul>

      <Modal open={dialog?.type === "entry"} onClose={() => setDialog(null)} title={dialog?.type === "entry" ? `Ingreso: ${dialog.supply.name}` : "Ingreso"}>
        {dialog?.type === "entry" && <EntryForm supply={dialog.supply} onDone={(s) => done(s, "Ingreso registrado")} onCancel={() => setDialog(null)} />}
      </Modal>
      <Modal open={dialog?.type === "adjust"} onClose={() => setDialog(null)} title={dialog?.type === "adjust" ? `Ajuste: ${dialog.supply.name}` : "Ajuste"}>
        {dialog?.type === "adjust" && <AdjustForm supply={dialog.supply} onDone={(s) => done(s, "Ajuste guardado")} onCancel={() => setDialog(null)} />}
      </Modal>
      <Modal open={dialog?.type === "new"} onClose={() => setDialog(null)} title="Nuevo insumo">
        {dialog?.type === "new" && <SupplyForm onDone={(s) => done(s, "Insumo creado")} onCancel={() => setDialog(null)} />}
      </Modal>
      <Modal open={dialog?.type === "history"} onClose={() => setDialog(null)} title={dialog?.type === "history" ? `Historial: ${dialog.supply.name}` : "Historial"}>
        {dialog?.type === "history" && <History supply={dialog.supply} />}
      </Modal>

      <div aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-6 flex justify-center">
        {toast && <p className="animate-[pop_160ms_ease-out] rounded-full bg-cafe-900 px-5 py-3 text-sm font-semibold text-white shadow-xl">{toast}</p>}
      </div>
    </section>
  );
}

const MOVE_TONE = { ingreso: "ok", venta: "neutral", anulacion: "warn", ajuste: "danger" } as const;

function History({ supply }: { supply: SupplyRow }) {
  const [moves, setMoves] = useState<Movement[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    apiFetch<{ movements: Movement[] }>(`/api/supplies/${supply.id}`)
      .then((r) => setMoves(r.movements))
      .catch((e) => setError(e instanceof ApiError ? e.message : "No se pudo cargar el historial"));
  }, [supply.id]);
  if (error) return <p className="text-rosa-700">{error}</p>;
  if (!moves) return <p className="text-cafe-500">Cargando…</p>;
  if (!moves.length) return <p className="text-cafe-500">Sin movimientos.</p>;
  return (
    <ol className="divide-y divide-cafe-100">
      {moves.map((m) => (
        <li key={m.id} className="flex items-start gap-3 py-3">
          <Badge tone={MOVE_TONE[m.type]} className="mt-0.5 w-20 justify-center">
            {MOVEMENT_LABEL[m.type]}
          </Badge>
          <div className="min-w-0 flex-1 text-sm">
            <p className="text-cafe-500">{formatDateTime(m.createdAt)}</p>
            {m.note && <p className="text-cafe-900">{m.note}</p>}
            {m.invoiceId && (
              <Link href={`/admin/facturas/${m.invoiceId}`} className="text-rosa-600 hover:underline">
                Ver factura
              </Link>
            )}
          </div>
          <span className={cn("font-semibold tabular-nums", m.qty > 0 ? "text-emerald-700" : "text-cafe-900")}>{formatSignedQty(m.qty, supply.unit)}</span>
        </li>
      ))}
    </ol>
  );
}
