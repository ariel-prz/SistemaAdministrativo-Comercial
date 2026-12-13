"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { Logo } from "@/components/ui/Logo";
import { cn } from "@/components/ui/cn";
import { apiFetch } from "@/lib/api-client";

type Order = { saleId: number; turn: number; status: "recibido" | "en_preparacion" | "despachado"; dispatchedAt: string | null };

const POLL_MS = 5_000;
/** Listos que se muestran: los últimos, para que el cliente vea su número sin una lista eterna. */
const READY_SHOWN = 6;

/** Pantalla de turnos para TV: "Preparando" y "Listos para retirar". Ocupa toda la pantalla. */
export function TurnsDisplay() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [offline, setOffline] = useState(false);

  const load = useCallback(async () => {
    try {
      setOrders((await apiFetch<{ orders: Order[] }>("/api/kitchen")).orders);
      setOffline(false);
    } catch {
      setOffline(true);
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
    const id = setInterval(() => void load(), POLL_MS);
    return () => clearInterval(id);
  }, [load]);

  const preparing = orders.filter((o) => o.status !== "despachado").sort((a, b) => a.turn - b.turn);
  const ready = orders
    .filter((o) => o.status === "despachado")
    .sort((a, b) => (b.dispatchedAt ?? "").localeCompare(a.dispatchedAt ?? ""))
    .slice(0, READY_SHOWN);

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-crema p-6 sm:p-10">
      <header className="flex items-center justify-between gap-4">
        <Logo size={64} />
        <p className="font-display text-3xl text-cafe-700 sm:text-5xl">Turnos</p>
        <Link href="/pos/cocina" className="text-sm font-semibold text-cafe-500 hover:text-rosa-700">
          Salir
        </Link>
      </header>
      <div className="mt-6 grid min-h-0 flex-1 gap-6 md:grid-cols-2">
        <Column title="Preparando" tone="bg-amarillo-100 text-cafe-900" turns={preparing} empty="Sin pedidos en cola" />
        <Column title="¡Listos para retirar!" tone="bg-rosa-600 text-white" turns={ready} empty="Aún no hay pedidos listos" highlight />
      </div>
      <p className="mt-4 text-center text-sm text-cafe-500">
        {offline ? "Sin conexión, reintentando…" : "Escanea el QR de tu ticket para seguir tu pedido en el celular."}
      </p>
    </div>
  );
}

function Column({ title, tone, turns, empty, highlight = false }: { title: string; tone: string; turns: Order[]; empty: string; highlight?: boolean }) {
  return (
    <section className="flex min-h-0 flex-col overflow-hidden rounded-[var(--radius-card)] bg-white shadow-suave" aria-live="polite">
      <h2 className={cn("px-6 py-4 text-center text-2xl font-semibold sm:text-3xl", tone)}>{title}</h2>
      {turns.length === 0 ? (
        <p className="grid flex-1 place-items-center p-6 text-xl text-cafe-500">{empty}</p>
      ) : (
        <ul className="grid flex-1 auto-rows-min grid-cols-2 gap-4 overflow-hidden p-6 lg:grid-cols-3">
          {turns.map((o, i) => (
            <li
              key={o.saleId}
              className={cn(
                "grid aspect-[3/2] place-items-center rounded-2xl font-display text-6xl tabular-nums sm:text-7xl",
                highlight ? "bg-rosa-50 text-rosa-700" : "bg-crema text-cafe-700",
                highlight && i === 0 && "animate-[pop_240ms_ease-out] ring-4 ring-rosa-500",
              )}
            >
              {o.turn}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
