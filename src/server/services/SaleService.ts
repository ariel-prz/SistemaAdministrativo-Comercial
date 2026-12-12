import {
  Cart,
  CashRegisterClosedError,
  Customer,
  InsufficientStockError,
  Money,
  NotFoundError,
  PaymentRejectedError,
  type CartLine,
  type Ingredient,
  type Invoice,
  type PaymentInput,
  type PaymentResult,
  type PaymentSimulator,
  type SaleTotals,
  type StockShortage,
} from "@/domain";
import type { Repositories, UnitOfWork } from "../repositories";

export type CheckoutCommand = {
  userId: number;
  items: { productId: number; qty: number }[];
  discountCents?: number;
  customer?: { idNumber: string; name: string; email?: string | null };
  payment: PaymentInput;
};

export type CheckoutReceipt = {
  saleId: number;
  invoice: Invoice;
  lines: CartLine[];
  totals: SaleTotals;
  payment: PaymentResult;
};

/**
 * Venta atómica (POST /api/checkout).
 * 1. Recalcula todo con precios de la base. 2. Verifica stock sin cobrar.
 * 3. Simula el pago; si se rechaza, guarda el intento y no hay venta.
 * 0. Exige caja abierta: sin turno no se vende (se revisa otra vez dentro de la transacción).
 * 4. Si se aprueba, UNA transacción escribe venta, líneas, pago, stock, movimientos y factura.
 */
export class SaleService {
  constructor(
    private readonly repos: Repositories,
    private readonly uow: UnitOfWork,
    private readonly payments: PaymentSimulator,
  ) {}

  /** Arma el carrito y sus totales sin escribir nada (útil para previsualizar en el POS). */
  async quote(items: CheckoutCommand["items"], discountCents = 0) {
    const cart = await this.buildCart(items);
    const ivaRate = await this.repos.settings.getIvaRate();
    return { cart, totals: cart.totals(ivaRate, Money.of(discountCents)) };
  }

  async checkout(cmd: CheckoutCommand): Promise<CheckoutReceipt> {
    if (!(await this.repos.cashSessions.findOpen())) throw new CashRegisterClosedError();
    const { cart, totals } = await this.quote(cmd.items, cmd.discountCents);
    const customer = cmd.customer
      ? new Customer(null, cmd.customer.idNumber, cmd.customer.name, cmd.customer.email ?? null)
      : Customer.finalConsumer();

    const recipes = await this.repos.recipes.findByProducts(cart.productIds());
    const needs = cart.supplyRequirements(recipes);
    await this.assertStock(needs);

    const payment = this.payments.process(totals.total, cmd.payment);
    if (!payment.isApproved) {
      const attemptId = await this.repos.payments.record(payment, { saleId: null, userId: cmd.userId });
      throw new PaymentRejectedError(payment.reason ?? "Pago rechazado", attemptId);
    }

    return this.uow.run(async (tx) => {
      // Guarda real: si cerraron la caja entre la lectura y el cobro, se deshace todo.
      const session = await tx.cashSessions.findOpen();
      if (!session) throw new CashRegisterClosedError();
      const customerId = await tx.customers.upsert(customer);
      const lines = cart.items();
      const saleId = await tx.sales.create({ userId: cmd.userId, customerId, cashSessionId: session.id, totals, lines });

      // Descuento con guarda: si otro cajero vendió el último insumo, se deshace todo.
      const shortages: StockShortage[] = [];
      for (const need of needs) {
        if (!(await tx.supplies.decrement(need.supplyId, need.qty))) {
          const s = await tx.supplies.findById(need.supplyId);
          shortages.push({ supplyId: need.supplyId, name: s?.name ?? `#${need.supplyId}`, required: need.qty, available: s?.stockQty ?? 0 });
        }
      }
      if (shortages.length > 0) throw new InsufficientStockError(shortages);

      await tx.payments.record(payment, { saleId, userId: cmd.userId });
      const number = await tx.invoices.nextNumber();
      const invoice = await tx.invoices.create({
        number,
        saleId,
        customerId,
        subtotal: totals.subtotal,
        discount: totals.discount,
        ivaBps: totals.ivaRate.bps,
        iva: totals.iva,
        total: totals.total,
        paymentMethod: payment.method,
      });
      await tx.stockMovements.addMany(
        needs.map((n) => ({ supplyId: n.supplyId, type: "venta" as const, qty: -n.qty, saleId, invoiceId: invoice.id, userId: cmd.userId })),
      );
      return { saleId, invoice, lines, totals, payment };
    });
  }

  private async buildCart(items: CheckoutCommand["items"]): Promise<Cart> {
    const ids = [...new Set(items.map((i) => i.productId))];
    const products = await this.repos.products.findManyByIds(ids);
    const byId = new Map(products.map((p) => [p.id, p]));
    const cart = new Cart();
    for (const item of items) {
      const product = byId.get(item.productId);
      if (!product) throw new NotFoundError("Producto", item.productId);
      cart.add(product, item.qty);
    }
    return cart;
  }

  /** Lectura previa: si no alcanza, error SIN cobrar. La guarda real está en la transacción. */
  private async assertStock(needs: Ingredient[]) {
    const supplies = await this.repos.supplies.findManyByIds(needs.map((n) => n.supplyId));
    const byId = new Map(supplies.map((s) => [s.id, s]));
    const shortages = needs
      .filter((n) => !byId.get(n.supplyId)?.canCover(n.qty))
      .map((n) => {
        const s = byId.get(n.supplyId);
        return { supplyId: n.supplyId, name: s?.name ?? `#${n.supplyId}`, required: n.qty, available: s?.stockQty ?? 0 };
      });
    if (shortages.length > 0) throw new InsufficientStockError(shortages);
  }
}
