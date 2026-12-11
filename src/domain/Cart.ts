import { computeTotals } from "@/server/money";
import { ValidationError } from "./errors";
import { IvaRate } from "./IvaRate";
import { Money } from "./Money";
import type { Product } from "./Product";
import type { Ingredient, Recipe } from "./Recipe";

export type CartLine = {
  readonly product: Product;
  readonly qty: number;
  readonly lineTotal: Money;
};

export type SaleTotals = {
  gross: Money; // suma de líneas, con IVA
  discount: Money;
  total: Money; // lo que paga el cliente
  subtotal: Money; // base imponible
  iva: Money;
  ivaRate: IvaRate;
};

export const MAX_QTY_PER_LINE = 99;

/**
 * Carrito del punto de venta. Solo acepta productos leídos de la base,
 * así el precio nunca viene del navegador.
 */
export class Cart {
  private readonly lines = new Map<number, { product: Product; qty: number }>();

  add(product: Product, qty = 1): this {
    product.assertSellable();
    if (!Number.isInteger(qty) || qty <= 0) {
      throw new ValidationError(`Cantidad inválida: ${qty}`);
    }
    const current = this.lines.get(product.id)?.qty ?? 0;
    if (current + qty > MAX_QTY_PER_LINE) {
      throw new ValidationError(`Máximo ${MAX_QTY_PER_LINE} unidades de ${product.name}`);
    }
    this.lines.set(product.id, { product, qty: current + qty });
    return this;
  }

  remove(productId: number): this {
    this.lines.delete(productId);
    return this;
  }

  isEmpty(): boolean {
    return this.lines.size === 0;
  }

  items(): CartLine[] {
    return [...this.lines.values()].map(({ product, qty }) => ({
      product,
      qty,
      lineTotal: product.price.times(qty),
    }));
  }

  productIds(): number[] {
    return [...this.lines.keys()];
  }

  /** Totales con IVA incluido; el descuento se aplica sobre el total. */
  totals(ivaRate: IvaRate, discount: Money = Money.ZERO): SaleTotals {
    if (this.isEmpty()) throw new ValidationError("El carrito está vacío");
    const t = computeTotals(
      this.items().map((l) => ({ unitPriceCents: l.product.price.cents, qty: l.qty })),
      ivaRate.bps,
      discount.cents,
    );
    return {
      gross: Money.of(t.grossCents),
      discount: Money.of(t.discountCents),
      total: Money.of(t.totalCents),
      subtotal: Money.of(t.subtotalCents),
      iva: Money.of(t.ivaCents),
      ivaRate,
    };
  }

  /** Insumos totales que consume el carrito, sumados por insumo. */
  supplyRequirements(recipes: ReadonlyMap<number, Recipe>): Ingredient[] {
    const bySupply = new Map<number, number>();
    for (const { product, qty } of this.lines.values()) {
      const recipe = recipes.get(product.id);
      if (!recipe) continue; // producto sin receta (ej. reventa) no descuenta insumos
      for (const need of recipe.requirementsFor(qty)) {
        bySupply.set(need.supplyId, (bySupply.get(need.supplyId) ?? 0) + need.qty);
      }
    }
    return [...bySupply].map(([supplyId, qty]) => ({ supplyId, qty }));
  }
}
