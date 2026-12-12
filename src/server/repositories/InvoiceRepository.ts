import { and, desc, eq, gte, lt, sql } from "drizzle-orm";
import { counters, customers, invoices, type PaymentMethod, type SaleStatus } from "@/db/schema";
import { Invoice, Money } from "@/domain";
import { DrizzleRepository } from "./DrizzleRepository";

export type NewInvoice = {
  saleId: number;
  customerId: number;
  subtotal: Money;
  discount: Money;
  ivaBps: number;
  iva: Money;
  total: Money;
  paymentMethod: PaymentMethod;
};

export type InvoiceFilter = {
  status?: SaleStatus;
  from?: Date;
  to?: Date;
  limit?: number;
  offset?: number;
};

export type InvoiceListItem = { invoice: Invoice; customerName: string; customerIdNumber: string };

export interface InvoiceRepository {
  /** Incrementa el contador `invoice` y devuelve el nuevo número. Usar dentro de la transacción. */
  nextNumber(): Promise<number>;
  create(input: NewInvoice & { number: number }): Promise<Invoice>;
  findById(id: number): Promise<Invoice | null>;
  list(filter?: InvoiceFilter): Promise<InvoiceListItem[]>;
  /** Persiste el estado de anulación de una factura. */
  saveVoid(invoice: Invoice): Promise<void>;
}

type Row = typeof invoices.$inferSelect;

function toEntity(r: Row): Invoice {
  return new Invoice({
    id: r.id,
    number: r.number,
    saleId: r.saleId,
    customerId: r.customerId,
    subtotal: Money.of(r.subtotalCents),
    discount: Money.of(r.discountCents),
    ivaBps: r.ivaBps,
    iva: Money.of(r.ivaCents),
    total: Money.of(r.totalCents),
    paymentMethod: r.paymentMethod,
    status: r.status,
    voidReason: r.voidReason,
    voidedAt: r.voidedAt,
    voidedBy: r.voidedBy,
    createdAt: r.createdAt,
  });
}

export class DrizzleInvoiceRepository extends DrizzleRepository implements InvoiceRepository {
  async nextNumber() {
    const [row] = await this.db
      .insert(counters)
      .values({ name: "invoice", value: 1 })
      .onConflictDoUpdate({ target: counters.name, set: { value: sql`${counters.value} + 1` } })
      .returning({ value: counters.value });
    return row.value;
  }

  async create(input: NewInvoice & { number: number }) {
    const [row] = await this.db
      .insert(invoices)
      .values({
        number: input.number,
        saleId: input.saleId,
        customerId: input.customerId,
        subtotalCents: input.subtotal.cents,
        discountCents: input.discount.cents,
        ivaBps: input.ivaBps,
        ivaCents: input.iva.cents,
        totalCents: input.total.cents,
        paymentMethod: input.paymentMethod,
      })
      .returning();
    return toEntity(row);
  }

  async findById(id: number) {
    const [row] = await this.db.select().from(invoices).where(eq(invoices.id, id));
    return row ? toEntity(row) : null;
  }

  async list(filter: InvoiceFilter = {}) {
    const rows = await this.db
      .select({ invoice: invoices, customerName: customers.name, customerIdNumber: customers.idNumber })
      .from(invoices)
      .innerJoin(customers, eq(invoices.customerId, customers.id))
      .where(
        and(
          filter.status ? eq(invoices.status, filter.status) : undefined,
          filter.from ? gte(invoices.createdAt, filter.from) : undefined,
          filter.to ? lt(invoices.createdAt, filter.to) : undefined,
        ),
      )
      .orderBy(desc(invoices.number))
      .limit(filter.limit ?? 50)
      .offset(filter.offset ?? 0);
    return rows.map((r) => ({
      invoice: toEntity(r.invoice),
      customerName: r.customerName,
      customerIdNumber: r.customerIdNumber,
    }));
  }

  async saveVoid(invoice: Invoice) {
    await this.db
      .update(invoices)
      .set({
        status: invoice.status,
        voidReason: invoice.voidReason,
        voidedAt: invoice.voidedAt,
        voidedBy: invoice.voidedBy,
      })
      .where(eq(invoices.id, invoice.id));
  }
}
