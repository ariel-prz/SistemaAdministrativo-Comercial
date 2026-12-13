"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { Textarea } from "@/components/ui/Textarea";
import { TurnTicket } from "@/components/turno/TurnTicket";
import { ApiError, apiFetch } from "@/lib/api-client";
import { formatDateTime, PAYMENT_LABEL } from "@/lib/format";
import { formatIvaPercent, formatUSD } from "@/server/money";

type Detail = {
  ticket: { turn: number; code: string };
  invoice: {
    id: number;
    displayNumber: string;
    subtotalCents: number;
    discountCents: number;
    ivaBps: number;
    ivaCents: number;
    totalCents: number;
    paymentMethod: keyof typeof PAYMENT_LABEL;
    status: "pagada" | "anulada";
    voidReason: string | null;
    voidedAt: string | null;
    createdAt: string;
  };
  items: { id: number; nameSnapshot: string; unitPriceCents: number; qty: number; lineTotalCents: number }[];
  customer: { idNumber: string; name: string; email: string | null } | null;
  payment: { tenderedCents: number | null; changeCents: number | null; reference: string | null; cardLast4: string | null } | null;
  business: { name: string; tagline?: string; address: string; ruc: string };
};

export function InvoiceDetail({ id, canVoid }: { id: number; canVoid: boolean }) {
  const [data, setData] = useState<Detail | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [voiding, setVoiding] = useState(false);
  const [reason, setReason] = useState("");
  const [voidError, setVoidError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      setData(await apiFetch<Detail>(`/api/invoices/${id}`));
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "No se pudo cargar la factura");
    }
  }, [id]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, [load]);

  async function confirmVoid(e: React.FormEvent) {
    e.preventDefault();
    if (reason.trim().length < 5) return setVoidError("Escribe un motivo de al menos 5 caracteres");
    setBusy(true);
    setVoidError(null);
    try {
      await apiFetch(`/api/invoices/${id}/void`, { method: "POST", json: { reason: reason.trim() } });
      setVoiding(false);
      await load();
    } catch (err) {
      setVoidError(err instanceof ApiError ? (err.fields.reason ?? err.message) : "No se pudo anular");
    } finally {
      setBusy(false);
    }
  }

  if (error) return <p className="rounded-xl bg-rosa-50 px-4 py-3 text-rosa-700">{error}</p>;
  if (!data) return <div className="mx-auto h-[36rem] max-w-2xl animate-pulse rounded-[var(--radius-card)] bg-white" />;

  const { invoice: inv, items, customer, payment, business, ticket } = data;
  const voided = inv.status === "anulada";

  return (
    <div className="mx-auto max-w-2xl">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3 print:hidden">
        <Link href="/admin/facturas" className="text-sm font-semibold text-cafe-500 hover:text-rosa-600">
          ← Facturas
        </Link>
        <div className="flex gap-2">
          {canVoid && !voided && (
            <Button variant="ghost" onClick={() => setVoiding(true)}>
              Anular
            </Button>
          )}
          <Button variant="secondary" onClick={() => window.print()}>
            Imprimir
          </Button>
        </div>
      </div>

      <article className="relative overflow-hidden rounded-[var(--radius-card)] bg-white p-6 shadow-suave sm:p-10 print:rounded-none print:p-0 print:shadow-none">
        {voided && (
          <div aria-hidden="true" className="pointer-events-none absolute inset-0 grid place-items-center">
            <span className="-rotate-12 rounded-2xl border-4 border-rojo-500 px-6 py-2 font-display text-5xl text-rojo-500/70">ANULADA</span>
          </div>
        )}
        <header className="flex flex-wrap items-start justify-between gap-4 border-b border-dashed border-cafe-100 pb-6">
          <div>
            <p className="font-display text-2xl text-cafe-700">{business.name}</p>
            {business.tagline && <p className="text-sm text-cafe-500">{business.tagline}</p>}
            <p className="mt-2 text-sm text-cafe-500">
              RUC {business.ruc} · {business.address}
            </p>
          </div>
          <div className="text-right">
            <p className="text-sm text-cafe-500">Factura</p>
            <p className="font-semibold tabular-nums">{inv.displayNumber}</p>
            <p className="mt-1 text-sm text-cafe-500">{formatDateTime(inv.createdAt)}</p>
            <Badge tone={voided ? "danger" : "ok"} className="mt-2">
              {voided ? "Anulada" : "Pagada"}
            </Badge>
          </div>
        </header>

        <section className="grid gap-1 border-b border-dashed border-cafe-100 py-5 text-sm sm:grid-cols-2">
          <p>
            <span className="text-cafe-500">Cliente: </span>
            {customer?.name ?? "Consumidor final"}
          </p>
          <p className="sm:text-right">
            <span className="text-cafe-500">Cédula/RUC: </span>
            <span className="tabular-nums">{customer?.idNumber ?? "9999999999"}</span>
          </p>
        </section>

        <table className="mt-5 w-full text-sm">
          <thead className="text-cafe-500">
            <tr>
              <th className="pb-2 text-left font-normal">Producto</th>
              <th className="pb-2 text-right font-normal">Cant.</th>
              <th className="hidden pb-2 text-right font-normal sm:table-cell">P. unit.</th>
              <th className="pb-2 text-right font-normal">Total</th>
            </tr>
          </thead>
          <tbody>
            {items.map((it) => (
              <tr key={it.id} className="border-t border-cafe-50">
                <td className="py-2">{it.nameSnapshot}</td>
                <td className="py-2 text-right tabular-nums">{it.qty}</td>
                <td className="hidden py-2 text-right tabular-nums sm:table-cell">{formatUSD(it.unitPriceCents)}</td>
                <td className="py-2 text-right tabular-nums">{formatUSD(it.lineTotalCents)}</td>
              </tr>
            ))}
          </tbody>
        </table>

        <dl className="mt-5 ml-auto max-w-xs space-y-1 border-t border-dashed border-cafe-100 pt-4 text-sm">
          <Row label="Subtotal sin IVA" value={formatUSD(inv.subtotalCents)} />
          {inv.discountCents > 0 && <Row label="Descuento" value={`−${formatUSD(inv.discountCents)}`} />}
          <Row label={`IVA ${formatIvaPercent(inv.ivaBps)}`} value={formatUSD(inv.ivaCents)} />
          <div className="flex justify-between pt-2 text-lg font-semibold">
            <dt>Total</dt>
            <dd className="tabular-nums">{formatUSD(inv.totalCents)}</dd>
          </div>
        </dl>

        {!voided && (
          <div className="mt-6 sm:ml-auto sm:max-w-sm">
            <TurnTicket ticket={ticket} compact />
          </div>
        )}

        <footer className="mt-6 border-t border-dashed border-cafe-100 pt-4 text-sm text-cafe-500">
          <p>
            Pago: {PAYMENT_LABEL[inv.paymentMethod]}
            {payment?.tenderedCents != null && ` · recibido ${formatUSD(payment.tenderedCents)}, vuelto ${formatUSD(payment.changeCents ?? 0)}`}
            {payment?.cardLast4 && ` · tarjeta •••• ${payment.cardLast4}`}
            {payment?.reference && ` · ref. ${payment.reference}`}
          </p>
          {voided && (
            <p className="mt-2 text-rojo-500">
              Anulada el {inv.voidedAt && formatDateTime(inv.voidedAt)} · Motivo: {inv.voidReason}
            </p>
          )}
          <p className="mt-4 text-xs">Documento sin validez tributaria. Sistema de demostración.</p>
        </footer>
      </article>

      <Modal open={voiding} onClose={() => setVoiding(false)} title={`Anular ${inv.displayNumber}`}>
        <form onSubmit={confirmVoid} className="space-y-4">
          <p className="text-sm text-cafe-500">
            Se devuelven al inventario los insumos de esta venta y la factura queda marcada como anulada. No se puede deshacer.
          </p>
          <Textarea label="Motivo" value={reason} onChange={(e) => setReason(e.target.value)} maxLength={200} autoFocus error={voidError ?? undefined} />
          <div className="flex justify-end gap-3">
            <Button type="button" variant="ghost" onClick={() => setVoiding(false)}>
              Cancelar
            </Button>
            <Button type="submit" disabled={busy} className="bg-rosa-700 hover:bg-cafe-900">
              {busy ? "Anulando…" : "Anular factura"}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between text-cafe-700">
      <dt>{label}</dt>
      <dd className="tabular-nums">{value}</dd>
    </div>
  );
}
