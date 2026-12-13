/**
 * Convierte objetos de dominio en JSON para la API. Todo importe viaja en centavos (*Cents).
 */
import type { CartLine, CashSession, KitchenOrder, LedgerEntry, OrderTracking, PaymentResult, SaleTotals } from "@/domain";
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

/** Turno de caja para la API. `summary` va en vivo si está abierta. */
export function cashSessionDTO(s: CashSession, summary?: ReturnType<CashSession["summarize"]>) {
  const f = s.frozen;
  return {
    id: s.id,
    status: s.status,
    openedBy: s.openedBy,
    openedByName: s.openedByName,
    openedAt: s.openedAt.toISOString(),
    openingFloatCents: s.openingFloat.cents,
    closedBy: s.closedBy,
    closedByName: s.closedByName,
    closedAt: s.closedAt?.toISOString() ?? null,
    note: s.note,
    summary: summary
      ? {
          salesCount: summary.salesCount,
          cashTenderedCents: summary.cashTendered.cents,
          changeGivenCents: summary.changeGiven.cents,
          cashNetCents: summary.cashNet.cents,
          cardCents: summary.card.cents,
          transferCents: summary.transfer.cents,
          drawerMovementsCents: summary.drawerMovementsCents,
          totalSalesCents: summary.totalSales.cents,
          expectedCashCents: summary.expectedCash.cents,
        }
      : null,
    closing: f
      ? {
          salesCount: f.salesCount,
          cashNetCents: f.cashNet.cents,
          cardCents: f.card.cents,
          transferCents: f.transfer.cents,
          drawerMovementsCents: f.drawerMovementsCents,
          totalSalesCents: f.cashNet.cents + f.card.cents + f.transfer.cents,
          expectedCashCents: f.expectedCash.cents,
          countedCashCents: f.counted.cents,
          differenceCents: f.differenceCents,
        }
      : null,
  };
}

export function ledgerEntryDTO(e: LedgerEntry) {
  const p = e.props;
  return {
    id: p.id,
    account: p.account,
    kind: p.kind,
    amountCents: p.amountCents,
    description: p.description,
    occurredAt: p.occurredAt.toISOString(),
    cashSessionId: p.cashSessionId,
    groupId: p.groupId,
    reversesId: p.reversesId,
    reversedById: p.reversedById,
    reversible: e.isReversible && !e.isReversed,
    userName: p.userName,
    createdAt: p.createdAt.toISOString(),
  };
}

export function kitchenOrderDTO(o: KitchenOrder) {
  const p = o.props;
  return {
    saleId: p.saleId,
    turn: p.turn,
    status: p.status,
    paidAt: p.paidAt.toISOString(),
    customerName: p.customerName,
    items: p.items,
    startedAt: p.startedAt?.toISOString() ?? null,
    dispatchedAt: p.dispatchedAt?.toISOString() ?? null,
  };
}

/** Seguimiento público del pedido (QR del ticket). Sin cliente, montos ni ids internos. */
export function orderTrackingDTO(t: OrderTracking) {
  return {
    turn: t.turn,
    status: t.status,
    paidAt: t.paidAt.toISOString(),
    startedAt: t.startedAt?.toISOString() ?? null,
    dispatchedAt: t.dispatchedAt?.toISOString() ?? null,
    items: t.items,
  };
}
