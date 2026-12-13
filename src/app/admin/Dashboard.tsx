"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useTransition } from "react";
import { BarList } from "@/components/charts/BarList";
import { ColumnChart } from "@/components/charts/ColumnChart";
import { longDay, shortDay } from "@/components/charts/scale";
import { SegmentedBar } from "@/components/charts/SegmentedBar";
import { Badge } from "@/components/ui/Badge";
import { buttonClass } from "@/components/ui/Button";
import type { SupplyUnit } from "@/db/schema";
import { formatQty, formatTime, PAYMENT_LABEL } from "@/lib/format";
import { formatUSD } from "@/server/money";

type Method = keyof typeof PAYMENT_LABEL;

export type DashboardData = {
  today: { count: number; totalCents: number; ivaCents: number; averageTicketCents: number; byMethod: { method: Method; count: number; totalCents: number }[] };
  last7Days: { date: string; totalCents: number; count: number }[];
  topProducts: { productId: number; name: string; qty: number; totalCents: number }[];
  lowStockCount: number;
  lowStock: { id: number; name: string; stockQty: number; minQty: number; unit: SupplyUnit }[];
  flavorOfTheDay: { best: FlavorStat | null; worst: FlavorStat | null; ranking: FlavorStat[] };
};

type FlavorStat = { name: string; grams: number; scoops: number };

/** Colores por método de pago: validados para daltonismo y contraste ≥ 3:1 sobre blanco. */
const METHOD_COLOR: Record<Method, string> = { efectivo: "#C7135F", tarjeta: "#2B5597", transferencia: "#B86E00" };
const SERIES = "#C7135F";

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
const tickUSD = (cents: number) => `$${(cents / 100).toLocaleString("es-EC", { maximumFractionDigits: 0 })}`;

export function Dashboard({ userName, data, generatedAt }: { userName: string; data: DashboardData; generatedAt: string }) {
  const router = useRouter();
  const [refreshing, startRefresh] = useTransition();
  const refresh = () => startRefresh(() => router.refresh());

  // Se actualiza solo cada minuto mientras la pestaña está a la vista.
  useEffect(() => {
    const t = setInterval(() => document.visibilityState === "visible" && startRefresh(() => router.refresh()), 60_000);
    return () => clearInterval(t);
  }, [router]);

  const week = data.last7Days;
  const todayIso = week[week.length - 1]?.date;
  const weekTotal = week.reduce((s, d) => s + d.totalCents, 0);
  const weekCount = week.reduce((s, d) => s + d.count, 0);
  const firstName = userName.split(" ")[0];

  return (
    <div className="mx-auto max-w-6xl">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm text-cafe-500 first-letter:uppercase">{todayIso ? longDay(todayIso) : ""}</p>
          <h1 className="text-3xl font-semibold">Hola, {firstName}</h1>
        </div>
        <div className="flex items-center gap-3">
          <p className="text-xs text-cafe-500" aria-live="polite">
            {refreshing ? "Actualizando…" : `Actualizado ${formatTime(generatedAt)}`}
          </p>
          <button type="button" onClick={refresh} disabled={refreshing} className={buttonClass("secondary")}>
            Actualizar
          </button>
        </div>
      </header>

      {/* KPI: una cifra principal y tres de apoyo */}
      <section aria-label="Resumen de hoy" className="mt-6 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <div className="rounded-[var(--radius-card)] bg-rosa-600 p-5 text-white shadow-suave col-span-2 lg:col-span-1">
          <p className="text-sm text-white/90">Ventas de hoy</p>
          <p className="mt-1 text-5xl font-semibold tracking-tight">{formatUSD(data.today.totalCents)}</p>
          <p className="mt-2 text-sm text-white/90">IVA incluido: {formatUSD(data.today.ivaCents)}</p>
        </div>
        <Tile label="Ventas cobradas" value={String(data.today.count)} hint={data.today.count === 0 ? "Aún no hay ventas hoy" : "Solo pagadas, sin anuladas"} />
        <Tile label="Ticket promedio" value={formatUSD(data.today.averageTicketCents)} hint="Total ÷ número de ventas" />
        <Link
          href="/admin/inventario"
          className="group col-span-2 rounded-[var(--radius-card)] bg-white p-4 shadow-suave sm:col-span-1 sm:p-5 ring-1 ring-transparent transition hover:ring-amarillo-400"
        >
          <p className="text-sm text-cafe-500">Insumos bajo el mínimo</p>
          <p className="mt-1 text-3xl font-semibold text-cafe-900">{data.lowStockCount}</p>
          <p className="mt-2 text-sm">
            {data.lowStockCount > 0 ? (
              <Badge tone="warn">Revisar inventario →</Badge>
            ) : (
              <Badge tone="ok">Todo en orden</Badge>
            )}
          </p>
        </Link>
      </section>

      <FlavorOfTheDay data={data.flavorOfTheDay} />

      <div className="mt-6 grid gap-6 lg:grid-cols-[1.6fr_1fr]">
        <Card title="Ventas de los últimos 7 días" subtitle={`${formatUSD(weekTotal)} en ${plural(weekCount, "venta", "ventas")}`}>
          <ColumnChart
            ariaLabel="Ventas por día, últimos 7 días"
            data={week.map((d) => ({
              key: d.date,
              label: d.date === todayIso ? "Hoy" : shortDay(d.date),
              value: d.totalCents,
              tooltipTitle: d.date === todayIso ? "Hoy" : longDay(d.date),
              tooltipLines: [formatUSD(d.totalCents), plural(d.count, "venta", "ventas")],
            }))}
            highlightKey={todayIso}
            formatTick={tickUSD}
            formatValue={formatUSD}
            color={SERIES}
          />
          <DataTable
            caption="Ventas por día"
            head={["Día", "Ventas", "Total"]}
            rows={week.map((d) => [longDay(d.date), String(d.count), formatUSD(d.totalCents)])}
          />
        </Card>

        <Card title="Cómo pagan hoy" subtitle={data.today.count ? plural(data.today.count, "cobro", "cobros") : undefined}>
          {data.today.byMethod.length === 0 ? (
            <Empty>Cuando cobres la primera venta del día verás aquí la mezcla de efectivo, tarjeta y transferencia.</Empty>
          ) : (
            <>
              <SegmentedBar
                ariaLabel="Ventas de hoy por método de pago"
                segments={(Object.keys(PAYMENT_LABEL) as Method[]).map((m) => {
                  const hit = data.today.byMethod.find((b) => b.method === m);
                  return {
                    key: m,
                    label: PAYMENT_LABEL[m],
                    value: hit?.totalCents ?? 0,
                    valueLabel: formatUSD(hit?.totalCents ?? 0),
                    color: METHOD_COLOR[m],
                    detail: plural(hit?.count ?? 0, "venta", "ventas"),
                  };
                })}
              />
              <DataTable
                caption="Ventas de hoy por método"
                head={["Método", "Ventas", "Total"]}
                rows={data.today.byMethod.map((b) => [PAYMENT_LABEL[b.method], String(b.count), formatUSD(b.totalCents)])}
              />
            </>
          )}
        </Card>

        <Card title="Lo más vendido" subtitle="Unidades, últimos 7 días">
          {data.topProducts.length === 0 ? (
            <Empty>Todavía no hay ventas esta semana.</Empty>
          ) : (
            <BarList
              ariaLabel="Productos más vendidos"
              color={SERIES}
              rows={data.topProducts.map((p) => ({
                key: p.productId,
                label: p.name,
                value: p.qty,
                valueLabel: plural(p.qty, "u.", "u."),
                detail: `${formatUSD(p.totalCents)} vendidos`,
              }))}
            />
          )}
        </Card>

        <Card title="Para reponer" subtitle="Insumos en o bajo su mínimo">
          {data.lowStock.length === 0 ? (
            <Empty>Ningún insumo está bajo el mínimo.</Empty>
          ) : (
            <ul className="divide-y divide-cafe-50">
              {data.lowStock.map((s) => (
                <li key={s.id} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                  <span className="truncate text-cafe-900">{s.name}</span>
                  <span className="shrink-0 tabular-nums text-cafe-500">
                    <b className="font-semibold text-rosa-700">{formatQty(s.stockQty, s.unit)}</b> de {formatQty(s.minQty, s.unit)}
                  </span>
                </li>
              ))}
            </ul>
          )}
          <Link href="/admin/inventario" className="mt-4 inline-block text-sm font-semibold text-rosa-700 underline-offset-4 hover:underline">
            Ir a inventario
          </Link>
        </Card>
      </div>

      <nav aria-label="Atajos" className="mt-6 flex flex-wrap gap-3">
        <Link href="/pos" className={buttonClass("primary")}>Abrir caja</Link>
        <Link href="/admin/facturas" className={buttonClass("secondary")}>Ver facturas</Link>
        <Link href="/admin/promociones" className={buttonClass("secondary")}>Promociones</Link>
      </nav>
    </div>
  );
}

const scoopsLabel = (f: FlavorStat) => (f.grams === 0 ? "sin ventas" : `≈ ${plural(f.scoops, "bola", "bolas")}`);

/**
 * "Helado del día": estadística interna. El más vendido de la semana se luce y el
 * menos vendido se sugiere para una promoción. Bolas aproximadas a 90 g.
 */
function FlavorOfTheDay({ data }: { data: DashboardData["flavorOfTheDay"] }) {
  const { best, worst, ranking } = data;
  return (
    <section aria-labelledby="helado-del-dia" className="mt-6 overflow-hidden rounded-[var(--radius-card)] bg-white shadow-suave">
      <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-cafe-50 px-5 pt-5 pb-3 sm:px-6">
        <h2 id="helado-del-dia" className="text-lg font-semibold">
          Helado del día
        </h2>
        <p className="text-sm text-cafe-500">Sabores por gramos usados en ventas pagadas, últimos 7 días</p>
      </div>
      {ranking.length === 0 ? (
        <div className="p-5 sm:p-6">
          <Empty>No hay insumos de sabor (nombres que empiezan con &quot;Helado de&quot;) en el inventario.</Empty>
        </div>
      ) : (
        <div className="grid gap-px bg-cafe-50 md:grid-cols-2">
          <div className="bg-white p-5 sm:p-6">
            <p className="text-xs font-semibold tracking-wide text-cafe-500 uppercase">El favorito</p>
            {best ? (
              <>
                <p className="mt-1 font-display text-3xl text-cafe-700 capitalize">{best.name}</p>
                <p className="text-sm text-cafe-500">{scoopsLabel(best)} esta semana. Mantén stock suficiente.</p>
              </>
            ) : (
              <p className="mt-1 text-sm text-cafe-500">Aún no hay ventas de helado esta semana.</p>
            )}
            <ul className="mt-4 space-y-1.5 text-sm" aria-label="Ranking de sabores">
              {ranking.map((f, i) => (
                <li key={f.name} className="flex items-center gap-3">
                  <span className="w-5 text-right tabular-nums text-cafe-500">{i + 1}</span>
                  <span className="flex-1 capitalize">{f.name}</span>
                  <span className="tabular-nums text-cafe-500">{scoopsLabel(f)}</span>
                </li>
              ))}
            </ul>
          </div>
          <div className="bg-amarillo-100/60 p-5 sm:p-6">
            <p className="text-xs font-semibold tracking-wide text-cafe-500 uppercase">Para impulsar</p>
            {worst ? (
              <>
                <p className="mt-1 font-display text-3xl text-cafe-700 capitalize">{worst.name}</p>
                <p className="text-sm text-cafe-500">{scoopsLabel(worst)} esta semana, el que menos sale.</p>
                <p className="mt-4 rounded-xl bg-white px-4 py-3 text-sm text-cafe-900">
                  💡 Sugerencia: hazlo el <b>helado del día</b> con una promoción, por ejemplo 2×1 en conos de {worst.name} por la tarde, o
                  súmalo gratis como segunda bola en las copas.
                </p>
                <Link href="/admin/promociones" className={buttonClass("primary", "md", "mt-4")}>
                  Crear promoción
                </Link>
              </>
            ) : (
              <p className="mt-1 text-sm text-cafe-500">Con un solo sabor no hay comparación todavía.</p>
            )}
          </div>
        </div>
      )}
    </section>
  );
}

function Tile({ label, value, hint }: { label: string; value: string; hint: string }) {
  return (
    <div className="rounded-[var(--radius-card)] bg-white p-4 shadow-suave sm:p-5">
      <p className="text-sm text-cafe-500">{label}</p>
      <p className="mt-1 text-2xl font-semibold text-cafe-900 sm:text-3xl">{value}</p>
      <p className="mt-2 text-xs text-cafe-500 sm:text-sm">{hint}</p>
    </div>
  );
}

function Card({ title, subtitle, children }: { title: string; subtitle?: string; children: React.ReactNode }) {
  return (
    <section className="rounded-[var(--radius-card)] bg-white p-5 shadow-suave sm:p-6">
      <header className="mb-4">
        <h2 className="font-sans text-lg font-semibold text-cafe-900">{title}</h2>
        {subtitle && <p className="text-sm text-cafe-500">{subtitle}</p>}
      </header>
      {children}
    </section>
  );
}

function Empty({ children }: { children: React.ReactNode }) {
  return <p className="rounded-xl border border-dashed border-cafe-100 p-6 text-center text-sm text-cafe-500">{children}</p>;
}

/** Vista de tabla de cada gráfico: los mismos datos, accesibles sin color ni mouse. */
function DataTable({ caption, head, rows }: { caption: string; head: string[]; rows: string[][] }) {
  return (
    <details className="mt-4 text-sm">
      <summary className="cursor-pointer text-cafe-500 hover:text-cafe-900">Ver como tabla</summary>
      <table className="mt-2 w-full text-left">
        <caption className="sr-only">{caption}</caption>
        <thead>
          <tr className="text-cafe-500">
            {head.map((h, i) => (
              <th key={h} scope="col" className={i > 0 ? "py-1 text-right font-normal" : "py-1 font-normal"}>{h}</th>
            ))}
          </tr>
        </thead>
        <tbody className="tabular-nums">
          {rows.map((r) => (
            <tr key={r[0]} className="border-t border-cafe-50">
              {r.map((c, i) => (
                <td key={i} className={i > 0 ? "py-1.5 text-right" : "py-1.5 first-letter:uppercase"}>{c}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </details>
  );
}
