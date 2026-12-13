"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { cn } from "@/components/ui/cn";
import { ApiError, apiFetch } from "@/lib/api-client";
import { formatTime } from "@/lib/format";

type Status = "recibido" | "en_preparacion" | "despachado";
type Tracking = {
  turn: number;
  status: Status | null;
  paidAt: string;
  startedAt: string | null;
  dispatchedAt: string | null;
  items: { name: string; qty: number }[];
};

const POLL_MS = 5_000;

const STEPS: { status: Status; title: string; done: string; icon: string }[] = [
  { status: "recibido", title: "Recibido", done: "Tu pago está registrado y el pedido llegó a cocina.", icon: "🧾" },
  { status: "en_preparacion", title: "En preparación", done: "Estamos armando tu pedido, capa por capa.", icon: "🍨" },
  { status: "despachado", title: "¡Listo!", done: "Tu pedido está listo. Acércate al mostrador con tu turno.", icon: "🎉" },
];

export function OrderTracker({ code }: { code: string }) {
  const [data, setData] = useState<Tracking | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [missing, setMissing] = useState(false);

  const load = useCallback(async () => {
    try {
      setData(await apiFetch<Tracking>(`/api/pedidos/${encodeURIComponent(code)}`));
      setError(null);
    } catch (e) {
      if (e instanceof ApiError && e.status === 404) setMissing(true);
      else setError("Sin conexión. Reintentamos en unos segundos.");
    }
  }, [code]);

  const finished = missing || data?.status === "despachado" || data?.status === null;

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
    if (finished) return;
    const id = setInterval(() => document.visibilityState === "visible" && void load(), POLL_MS);
    const onVisible = () => document.visibilityState === "visible" && void load();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [load, finished]);

  return (
    <section className="mx-auto max-w-md px-5 py-10 sm:py-16">
      {missing ? (
        <Card>
          <p className="font-display text-2xl text-cafe-700">No encontramos este pedido</p>
          <p className="mt-2 text-cafe-500">Revisa que escaneaste el código de tu ticket. Si el problema sigue, pregunta en el mostrador.</p>
          <Link href="/menu" className="mt-5 inline-block font-semibold text-rosa-700 underline">
            Ver el menú
          </Link>
        </Card>
      ) : !data ? (
        <div className="h-96 animate-pulse rounded-[var(--radius-card)] bg-white" aria-label="Cargando tu pedido" />
      ) : (
        <Card>
          <p className="text-sm font-semibold tracking-wide text-cafe-500 uppercase">Tu turno</p>
          <p className="font-display text-7xl leading-none text-rosa-700 tabular-nums">{data.turn}</p>

          {data.status === null ? (
            <p className="mt-6 rounded-xl bg-rosa-50 px-4 py-3 text-rosa-700">Este pedido fue anulado. Si es un error, pregunta en el mostrador.</p>
          ) : (
            <Steps current={data.status} data={data} />
          )}

          <ul className="mt-6 divide-y divide-cafe-100 rounded-xl bg-crema text-sm">
            {data.items.map((it, i) => (
              <li key={i} className="flex justify-between px-4 py-2">
                <span>{it.name}</span>
                <span className="tabular-nums text-cafe-500">× {it.qty}</span>
              </li>
            ))}
          </ul>

          <p className="mt-4 text-xs text-cafe-500" aria-live="polite">
            {error ?? (finished ? `Pagado a las ${formatTime(data.paidAt)}` : `Se actualiza solo cada ${POLL_MS / 1000} segundos.`)}
          </p>
        </Card>
      )}
    </section>
  );
}

function Steps({ current, data }: { current: Status; data: Tracking }) {
  const idx = STEPS.findIndex((s) => s.status === current);
  const at: Record<Status, string | null> = { recibido: data.paidAt, en_preparacion: data.startedAt, despachado: data.dispatchedAt };
  return (
    <ol className="mt-6 space-y-3" aria-live="polite">
      {STEPS.map((s, i) => {
        const reached = i <= idx;
        const now = i === idx;
        return (
          <li
            key={s.status}
            aria-current={now ? "step" : undefined}
            className={cn(
              "flex gap-3 rounded-2xl border-2 p-3 transition duration-300",
              now ? "border-rosa-500 bg-rosa-50" : reached ? "border-transparent bg-crema" : "border-dashed border-cafe-100 opacity-60",
              now && s.status === "despachado" && "animate-[pop_240ms_ease-out] border-emerald-500 bg-emerald-50",
            )}
          >
            <span className={cn("grid size-10 shrink-0 place-items-center rounded-full text-xl", reached ? "bg-white" : "bg-cafe-50 grayscale")} aria-hidden="true">
              {s.icon}
            </span>
            <div className="min-w-0">
              <p className="font-semibold text-cafe-700">
                {s.title}
                {reached && at[s.status] && <span className="ml-2 text-xs font-normal text-cafe-500">{formatTime(at[s.status]!)}</span>}
              </p>
              {now && <p className="text-sm text-cafe-500">{s.done}</p>}
            </div>
          </li>
        );
      })}
    </ol>
  );
}

function Card({ children }: { children: React.ReactNode }) {
  return <div className="rounded-[var(--radius-card)] bg-white p-6 text-center shadow-suave sm:p-8 [&_ol]:text-left">{children}</div>;
}
