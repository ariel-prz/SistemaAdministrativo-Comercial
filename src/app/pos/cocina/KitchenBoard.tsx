"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Badge } from "@/components/ui/Badge";
import Link from "next/link";
import { Button, buttonClass } from "@/components/ui/Button";
import { cn } from "@/components/ui/cn";
import { ApiError, apiFetch } from "@/lib/api-client";
import { formatTime } from "@/lib/format";

type KitchenStatus = "recibido" | "en_preparacion" | "despachado";

type KitchenOrderJSON = {
  saleId: number;
  turn: number;
  status: KitchenStatus;
  paidAt: string;
  customerName: string | null;
  items: { name: string; qty: number }[];
  startedAt: string | null;
  dispatchedAt: string | null;
};

/** Cada cuánto se consulta la cocina. Sin tiempo real: un sondeo corto basta para un local. */
const POLL_MS = 5_000;
/** Despachados visibles: los últimos, para corregir de vista sin llenar la pantalla. */
const DISPATCHED_SHOWN = 8;

const COLUMNS: { status: KitchenStatus; title: string; hint: string; action?: string; tone: string }[] = [
  { status: "recibido", title: "Recibidos", hint: "Pagados, por empezar", action: "Empezar a preparar", tone: "border-t-rosa-500" },
  { status: "en_preparacion", title: "En preparación", hint: "Se están armando", action: "Marcar despachado", tone: "border-t-amarillo-400" },
  { status: "despachado", title: "Despachados", hint: "Entregados hoy", tone: "border-t-emerald-500" },
];

/** "hace 3 min" desde un instante, con el reloj del servidor corregido. */
function minutesSince(iso: string, now: number) {
  const m = Math.max(0, Math.floor((now - new Date(iso).getTime()) / 60_000));
  return m === 0 ? "recién" : `hace ${m} min`;
}

export function KitchenBoard() {
  const [orders, setOrders] = useState<KitchenOrderJSON[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState<number | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const [fresh, setFresh] = useState<Set<number>>(new Set());
  const known = useRef<Set<number> | null>(null);
  const skew = useRef(0);

  const load = useCallback(async () => {
    try {
      const r = await apiFetch<{ orders: KitchenOrderJSON[]; serverTime: string }>("/api/kitchen");
      skew.current = new Date(r.serverTime).getTime() - Date.now();
      // Resalta los pedidos que llegaron desde la última consulta (no en la primera carga).
      if (known.current) {
        const arrived = r.orders.filter((o) => !known.current!.has(o.saleId)).map((o) => o.saleId);
        if (arrived.length) setFresh((prev) => new Set([...prev, ...arrived]));
      }
      known.current = new Set(r.orders.map((o) => o.saleId));
      setOrders(r.orders);
      setNow(Date.now() + skew.current);
      setError(null);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "No se pudo cargar la cocina");
    }
  }, []);

  useEffect(() => {
    void load();
    const id = setInterval(() => {
      if (document.visibilityState === "visible") void load();
    }, POLL_MS);
    const onVisible = () => document.visibilityState === "visible" && void load();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [load]);

  async function advance(order: KitchenOrderJSON) {
    setBusy(order.saleId);
    setNotice(null);
    setFresh((prev) => {
      const next = new Set(prev);
      next.delete(order.saleId);
      return next;
    });
    try {
      const r = await apiFetch<{ status: KitchenStatus }>(`/api/kitchen/${order.saleId}/advance`, {
        method: "POST",
        json: { from: order.status },
      });
      const at = new Date().toISOString();
      setOrders((list) =>
        list?.map((o) =>
          o.saleId === order.saleId
            ? {
                ...o,
                status: r.status,
                startedAt: r.status === "en_preparacion" ? at : o.startedAt,
                dispatchedAt: r.status === "despachado" ? at : o.dispatchedAt,
              }
            : o,
        ) ?? null,
      );
    } catch (e) {
      // 409: otra pantalla ya lo movió. 404: se anuló. En ambos casos se recarga.
      setNotice(e instanceof ApiError ? e.message : "No se pudo actualizar el pedido");
      void load();
    } finally {
      setBusy(null);
    }
  }

  const by = (s: KitchenStatus) => {
    const list = (orders ?? []).filter((o) => o.status === s);
    // Despachados: los más recientes primero y solo los últimos.
    return s === "despachado"
      ? list.sort((a, b) => (b.dispatchedAt ?? "").localeCompare(a.dispatchedAt ?? "")).slice(0, DISPATCHED_SHOWN)
      : list;
  };
  const pending = (orders ?? []).filter((o) => o.status !== "despachado").length;

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl font-semibold">Cocina</h1>
          <p className="text-cafe-500">Cada venta pagada llega aquí. Se actualiza sola cada {POLL_MS / 1000} segundos.</p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          {orders && (
            <Badge tone={pending ? "warn" : "ok"} className="text-sm">
              {pending ? `${pending} ${pending === 1 ? "pedido pendiente" : "pedidos pendientes"}` : "Todo despachado"}
            </Badge>
          )}
          <Link href="/pos/turnos" target="_blank" className={buttonClass("secondary")}>
            Pantalla de turnos
          </Link>
        </div>
      </header>

      {error && (
        <div className="flex items-center justify-between gap-3 rounded-xl bg-rosa-50 px-4 py-3 text-sm text-rosa-700" role="alert">
          {error}
          <Button variant="secondary" onClick={() => void load()}>
            Reintentar
          </Button>
        </div>
      )}
      {notice && (
        <div className="rounded-xl bg-amarillo-100 px-4 py-3 text-sm text-cafe-900" role="status">
          {notice}
        </div>
      )}

      {orders === null && !error ? (
        <div className="grid gap-4 lg:grid-cols-3">
          {COLUMNS.map((c) => (
            <div key={c.status} className="h-72 animate-pulse rounded-[var(--radius-card)] bg-white" />
          ))}
        </div>
      ) : (
        <div className="grid items-start gap-4 lg:grid-cols-3">
          {COLUMNS.map((col) => {
            const list = by(col.status);
            return (
              <section
                key={col.status}
                aria-labelledby={`col-${col.status}`}
                className={cn("rounded-[var(--radius-card)] border-t-4 bg-cafe-50/60 p-3", col.tone)}
              >
                <div className="flex items-baseline justify-between px-1 pb-3">
                  <h2 id={`col-${col.status}`} className="text-xl font-semibold">
                    {col.title}
                  </h2>
                  <span className="text-sm text-cafe-500">
                    {col.hint} · <span className="font-semibold tabular-nums text-cafe-700">{list.length}</span>
                  </span>
                </div>
                {list.length === 0 ? (
                  <p className="rounded-2xl border border-dashed border-cafe-100 px-4 py-8 text-center text-sm text-cafe-500">
                    {col.status === "recibido" ? "Sin pedidos nuevos." : col.status === "en_preparacion" ? "Nada en preparación." : "Aún no se despacha nada hoy."}
                  </p>
                ) : (
                  <ul className="space-y-3">
                    {list.map((o) => (
                      <OrderCard
                        key={o.saleId}
                        order={o}
                        now={now}
                        isNew={fresh.has(o.saleId)}
                        action={col.action}
                        busy={busy === o.saleId}
                        onAdvance={() => void advance(o)}
                      />
                    ))}
                  </ul>
                )}
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}

function OrderCard({
  order,
  now,
  isNew,
  action,
  busy,
  onAdvance,
}: {
  order: KitchenOrderJSON;
  now: number;
  isNew: boolean;
  action?: string;
  busy: boolean;
  onAdvance: () => void;
}) {
  const done = order.status === "despachado";
  return (
    <li
      className={cn(
        "rounded-2xl bg-white p-4 shadow-suave transition",
        isNew && "ring-2 ring-rosa-500",
        done && "opacity-75",
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="font-display text-2xl text-cafe-700">Turno {order.turn}</p>
          <p className="text-sm text-cafe-500">
            Pagado {formatTime(order.paidAt)} · {minutesSince(order.paidAt, now)}
            {order.customerName && <> · {order.customerName}</>}
          </p>
        </div>
        {isNew && <Badge tone="danger" className="shrink-0">Nuevo</Badge>}
        {done && order.dispatchedAt && (
          <Badge tone="ok" className="shrink-0 whitespace-nowrap">
            Salió {formatTime(order.dispatchedAt)}
          </Badge>
        )}
      </div>
      <ul className="mt-3 space-y-1 border-t border-cafe-100 pt-3">
        {order.items.map((it, i) => (
          <li key={i} className="flex gap-3 text-lg leading-snug">
            <span className="min-w-8 font-semibold tabular-nums text-rosa-600">{it.qty}×</span>
            <span className="text-cafe-900">{it.name}</span>
          </li>
        ))}
      </ul>
      {action && (
        <Button size="lg" className="mt-4 w-full" variant={order.status === "recibido" ? "primary" : "secondary"} disabled={busy} onClick={onAdvance}>
          {busy ? "Guardando…" : action}
        </Button>
      )}
    </li>
  );
}
