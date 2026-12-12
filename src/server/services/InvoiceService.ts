import { NotFoundError, type Invoice } from "@/domain";
import type { InvoiceFilter, Repositories, UnitOfWork } from "../repositories";
import type { SettingsService } from "./SettingsService";

/** Facturas: listado, detalle imprimible y anulación con devolución de stock. */
export class InvoiceService {
  constructor(
    private readonly repos: Repositories,
    private readonly uow: UnitOfWork,
    private readonly settings: SettingsService,
  ) {}

  list(filter?: InvoiceFilter) {
    return this.repos.invoices.list(filter);
  }

  async get(id: number): Promise<Invoice> {
    const invoice = await this.repos.invoices.findById(id);
    if (!invoice) throw new NotFoundError("Factura", id);
    return invoice;
  }

  /** Todo lo que necesita la vista imprimible. */
  async getDetail(id: number) {
    const invoice = await this.get(id);
    const [items, customer, payment, business] = await Promise.all([
      this.repos.sales.listItems(invoice.saleId),
      this.repos.customers.findById(invoice.toJSON().customerId),
      this.repos.payments.findApprovedBySale(invoice.saleId),
      this.settings.getBusiness(),
    ]);
    return { invoice, items, customer, payment, business };
  }

  /**
   * Anula en una transacción: factura y venta pasan a "anulada" y se devuelve
   * al stock exactamente lo que la venta descontó (según sus movimientos).
   */
  async void(id: number, reason: string, userId: number): Promise<Invoice> {
    return this.uow.run(async (tx) => {
      const invoice = await tx.invoices.findById(id);
      if (!invoice) throw new NotFoundError("Factura", id);
      invoice.void({ reason, by: userId }); // lanza si ya estaba anulada

      await tx.invoices.saveVoid(invoice);
      await tx.sales.markVoided(invoice.saleId);

      const sold = (await tx.stockMovements.listBySale(invoice.saleId)).filter((m) => m.type === "venta");
      for (const m of sold) await tx.supplies.increment(m.supplyId, -m.qty);
      await tx.stockMovements.addMany(
        sold.map((m) => ({
          supplyId: m.supplyId,
          type: "anulacion" as const,
          qty: -m.qty,
          saleId: invoice.saleId,
          invoiceId: invoice.id,
          userId,
          note: reason.trim(),
        })),
      );
      return invoice;
    }, { reason: reason.trim() });
  }
}
