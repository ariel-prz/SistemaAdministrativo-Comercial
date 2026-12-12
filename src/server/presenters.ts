/**
 * Convierte objetos de dominio en JSON para la API. Todo importe viaja en centavos (*Cents).
 */
import type { CartLine, PaymentResult, SaleTotals } from "@/domain";
import type { CheckoutReceipt } from "./services";

export function totalsDTO(t: SaleTotals) {
  return {
    grossCents: t.gross.cents,
    discountCents: t.discount.cents,
    totalCents: t.total.cents,
    subtotalCents: t.subtotal.cents,
    ivaCents: t.iva.cents,
    ivaBps: t.ivaRate.bps,
    ivaLabel: t.ivaRate.label(),
  };
}

export function linesDTO(lines: CartLine[]) {
  return lines.map((l) => ({
    productId: l.product.id,
    name: l.product.name,
    unitPriceCents: l.product.price.cents,
    qty: l.qty,
    lineTotalCents: l.lineTotal.cents,
  }));
}

export function paymentDTO(p: PaymentResult) {
  return {
    method: p.method,
    status: p.status,
    amountCents: p.amount.cents,
    tenderedCents: p.details.tendered?.cents ?? null,
    changeCents: p.details.change?.cents ?? null,
    reference: p.details.reference ?? null,
    cardLast4: p.details.cardLast4 ?? null,
  };
}

export function receiptDTO(r: CheckoutReceipt) {
  return {
    saleId: r.saleId,
    invoice: r.invoice.toJSON(),
    lines: linesDTO(r.lines),
    totals: totalsDTO(r.totals),
    payment: paymentDTO(r.payment),
  };
}
