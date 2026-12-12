"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { cn } from "@/components/ui/cn";
import { Segmented } from "@/components/ui/Segmented";
import { LocalCalendar } from "@/domain/LocalCalendar";
import { ApiError, apiFetch } from "@/lib/api-client";
import { formatDate, formatTime, PAYMENT_LABEL } from "@/lib/format";
import { formatUSD } from "@/server/money";

type InvoiceRow = {
  id: number;
  displayNumber: string;
  totalCents: number;
  paymentMethod: keyof typeof PAYMENT_LABEL;
  status: "pagada" | "anulada";
  createdAt: string;
  customerName: string;
  customerIdNumber: string;
};

const RANGES = [
  { id: "hoy", label: "Hoy", days: 1 },
  { id: "7d", label: "7 días", days: 7 },
  { id: "30d", label: "30 días", days: 30 },
  { id: "todo", label: "Todo", days: 0 },
] as const;
const STATUS = [
  { id: "", label: "Todas" },
  { id: "pagada", label: "Pagadas" },
  { id: "anulada", label: "Anuladas" },
] as const;

export function InvoiceList() {
  const [range, setRange] = useState<(typeof RANGES)[number]["id"]>("7d");
  const [status, setStatus] = useState<(typeof STATUS)[number]["id"]>("");
  const [query, setQuery] = useState("");
  const [rows, setRows] = useState<InvoiceRow[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setRows(null);
    const params = new URLSearchParams({ limit: "200" });
    const days = RANGES.find((r) => r.id === range)!.days;
    if (days) {
      const r = LocalCalendar.ecuador().lastDays(new Date(), days);
      params.set("from", r.from.toISOString());
      params.set("to", r.to.toISOString());
    }
    if (status) params.set("status", status);
    try {
      const { invoices } = await apiFetch<{ invoices: InvoiceRow[] }>(`/api/invoices?${params}`);
      setRows(invoices);
      setError(null);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "No se pudieron cargar las facturas");
      setRows([]);
    }
  }, [range, status]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, [load]);

  const visible = useMemo(() => {
    const q = query.trim().toLocaleLowerCase("es");
    if (!q) return rows ?? [];
    return (rows ?? []).filter(
      (r) => r.displayNumber.includes(q) || r.customerName.toLocaleLowerCase("es").includes(q) || r.customerIdNumber.includes(q),
    );
  }, [rows, query]);
  const paid = visible.filter((r) => r.status === "pagada");
  const totalPaid = paid.reduce((a, r) => a + r.totalCents, 0);

  return (
    <section>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-semibold">Facturas</h1>
          <p className="mt-1 text-cafe-500">
            {rows ? `${plural(paid.length, "pagada", "pagadas")} por ${formatUSD(totalPaid)}` : "Cargando…"}
            {rows && visible.length !== paid.length && ` · ${plural(visible.length - paid.length, "anulada", "anuladas")}`}
          </p>
        </div>
      </div>

      <div className="mt-6 flex flex-col gap-3 lg:flex-row lg:items-center">
        <Segmented options={RANGES} value={range} onChange={setRange} label="Periodo" />
        <Segmented options={STATUS} value={status} onChange={setStatus} label="Estado" />
        <input
          type="search"
          placeholder="Número, cliente o cédula"
          aria-label="Buscar factura"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className="h-11 rounded-full border border-cafe-100 bg-white px-4 text-base focus:border-rosa-500 focus:outline-none lg:ml-auto lg:w-72"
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

      <div className="mt-6 overflow-hidden rounded-[var(--radius-card)] bg-white shadow-suave">
        <table className="w-full text-left text-sm">
          <thead className="hidden bg-cafe-50 text-cafe-700 md:table-header-group">
            <tr>
              <th className="px-5 py-3 font-semibold">Factura</th>
              <th className="px-5 py-3 font-semibold">Fecha</th>
              <th className="px-5 py-3 font-semibold">Cliente</th>
              <th className="px-5 py-3 font-semibold">Pago</th>
              <th className="px-5 py-3 text-right font-semibold">Total</th>
              <th className="px-5 py-3 font-semibold">Estado</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-cafe-100">
            {rows === null &&
              Array.from({ length: 6 }, (_, i) => (
                <tr key={i}>
                  <td colSpan={6} className="px-5 py-4">
                    <div className="h-5 animate-pulse rounded bg-cafe-50" />
                  </td>
                </tr>
              ))}
            {rows !== null && visible.length === 0 && !error && (
              <tr>
                <td colSpan={6} className="px-5 py-12 text-center text-cafe-500">
                  No hay facturas en este periodo.
                </td>
              </tr>
            )}
            {visible.map((r) => (
              <tr key={r.id} className="grid grid-cols-2 gap-x-3 gap-y-1 px-5 py-4 hover:bg-crema md:table-row md:p-0">
                <td className="font-semibold md:px-5 md:py-3">
                  <Link href={`/admin/facturas/${r.id}`} className="text-cafe-900 underline-offset-4 hover:text-rosa-600 hover:underline">
                    {r.displayNumber}
                  </Link>
                </td>
                <td className="text-right text-cafe-500 md:px-5 md:py-3 md:text-left">
                  {formatDate(r.createdAt)} · {formatTime(r.createdAt)}
                </td>
                <td className="md:px-5 md:py-3">
                  {r.customerName}
                  <span className="block text-xs text-cafe-500">{r.customerIdNumber}</span>
                </td>
                <td className="text-right md:px-5 md:py-3 md:text-left">{PAYMENT_LABEL[r.paymentMethod]}</td>
                <td className={cn("font-semibold tabular-nums md:px-5 md:py-3 md:text-right", r.status === "anulada" && "text-cafe-500 line-through")}>
                  {formatUSD(r.totalCents)}
                </td>
                <td className="text-right md:px-5 md:py-3 md:text-left">
                  <Badge tone={r.status === "pagada" ? "ok" : "danger"}>{r.status === "pagada" ? "Pagada" : "Anulada"}</Badge>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}


function plural(n: number, one: string, many: string) {
  return `${n} ${n === 1 ? one : many}`;
}
