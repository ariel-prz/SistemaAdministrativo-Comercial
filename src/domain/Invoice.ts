import type { PaymentMethod, SaleStatus } from "@/db/schema";
import { formatInvoiceNumber } from "@/server/money";
import { ConflictError, ValidationError } from "./errors";
import { Money } from "./Money";

export type InvoiceProps = {
  id: number;
  number: number;
  saleId: number;
  customerId: number;
  subtotal: Money;
  discount: Money;
  ivaBps: number;
  iva: Money;
  total: Money;
  paymentMethod: PaymentMethod;
  status: SaleStatus;
  voidReason: string | null;
  voidedAt: Date | null;
  voidedBy: number | null;
  createdAt: Date;
};

export type VoidCommand = { reason: string; by: number; at?: Date };

/** Factura. Una factura anulada no se puede anular otra vez. */
export class Invoice {
  private props: InvoiceProps;

  constructor(props: InvoiceProps) {
    this.props = { ...props };
  }

  get id() { return this.props.id; }
  get number() { return this.props.number; }
  get saleId() { return this.props.saleId; }
  get status() { return this.props.status; }
  get total() { return this.props.total; }
  get voidReason() { return this.props.voidReason; }
  get voidedAt() { return this.props.voidedAt; }
  get voidedBy() { return this.props.voidedBy; }

  /** 001-001-000000123 */
  get displayNumber(): string {
    return formatInvoiceNumber(this.props.number);
  }

  isVoided(): boolean {
    return this.props.status === "anulada";
  }

  /** Cambia el estado en memoria; el servicio persiste el resultado. */
  void({ reason, by, at = new Date() }: VoidCommand): void {
    if (this.isVoided()) throw new ConflictError(`La factura ${this.displayNumber} ya está anulada`);
    const clean = reason.trim();
    if (clean.length < 5) throw new ValidationError("El motivo de anulación es obligatorio (mín. 5 caracteres)");
    this.props = { ...this.props, status: "anulada", voidReason: clean, voidedAt: at, voidedBy: by };
  }

  toJSON() {
    const p = this.props;
    return {
      id: p.id,
      number: p.number,
      displayNumber: this.displayNumber,
      saleId: p.saleId,
      customerId: p.customerId,
      subtotalCents: p.subtotal.cents,
      discountCents: p.discount.cents,
      ivaBps: p.ivaBps,
      ivaCents: p.iva.cents,
      totalCents: p.total.cents,
      paymentMethod: p.paymentMethod,
      status: p.status,
      voidReason: p.voidReason,
      voidedAt: p.voidedAt,
      voidedBy: p.voidedBy,
      createdAt: p.createdAt,
    };
  }
}
