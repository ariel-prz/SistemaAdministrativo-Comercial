import Link from "next/link";
import { Button, buttonClass } from "@/components/ui/Button";
import { TurnTicket } from "@/components/turno/TurnTicket";
import { formatUSD } from "@/server/money";
import type { CheckoutResult } from "./types";

const METHOD_LABEL = { efectivo: "Efectivo", tarjeta: "Tarjeta", transferencia: "Transferencia" } as const;

export function Receipt({ result, onNew }: { result: CheckoutResult; onNew: () => void }) {
  const { invoice, totals, payment, lines, ticket } = result;
  return (
    <div className="space-y-5 text-center">
      <div className="mx-auto grid size-16 animate-[pop_240ms_ease-out] place-items-center rounded-full bg-rosa-600 text-3xl text-white" aria-hidden="true">
        ✓
      </div>
      <div>
        <p className="text-sm text-cafe-500">Venta registrada</p>
        <p className="font-display text-2xl text-cafe-700">Factura {invoice.displayNumber}</p>
      </div>
      {ticket && <TurnTicket ticket={ticket} />}
      <ul className="divide-y divide-cafe-100 rounded-xl bg-crema text-left text-sm">
        {lines.map((l) => (
          <li key={l.productId} className="flex justify-between gap-3 px-4 py-2">
            <span>
              {l.qty} × {l.name}
            </span>
            <span className="tabular-nums">{formatUSD(l.lineTotalCents)}</span>
          </li>
        ))}
      </ul>
      <dl className="grid grid-cols-2 gap-y-1 text-left text-sm">
        <dt className="text-cafe-500">Subtotal sin IVA</dt>
        <dd className="text-right tabular-nums">{formatUSD(totals.subtotalCents)}</dd>
        <dt className="text-cafe-500">IVA {totals.ivaLabel ?? `${totals.ivaBps / 100} %`}</dt>
        <dd className="text-right tabular-nums">{formatUSD(totals.ivaCents)}</dd>
        <dt className="font-semibold">Total</dt>
        <dd className="text-right font-semibold tabular-nums">{formatUSD(totals.totalCents)}</dd>
        <dt className="text-cafe-500">Pago</dt>
        <dd className="text-right">{METHOD_LABEL[payment.method]}</dd>
        {payment.changeCents != null && (
          <>
            <dt className="text-lg font-semibold text-rosa-700">Vuelto</dt>
            <dd className="text-right text-lg font-semibold text-rosa-700 tabular-nums">{formatUSD(payment.changeCents)}</dd>
          </>
        )}
      </dl>
      <div className="flex gap-3">
        <Link href={`/admin/facturas/${invoice.id}`} target="_blank" className={buttonClass("secondary", "lg", "flex-1")}>
          Ver e imprimir
        </Link>
        <Button size="lg" className="flex-1" onClick={onNew} autoFocus>
          Nueva venta
        </Button>
      </div>
    </div>
  );
}
