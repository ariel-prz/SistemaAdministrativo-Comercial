import { assertIvaBps, DEFAULT_IVA_BPS, formatIvaPercent, splitIva } from "@/server/money";
import { Money } from "./Money";

/** Tarifa de IVA en puntos básicos (1500 = 15 %). Los precios ya la incluyen. */
export class IvaRate {
  private constructor(readonly bps: number) {}

  static fromBps(bps: number): IvaRate {
    assertIvaBps(bps);
    return new IvaRate(bps);
  }

  static default(): IvaRate {
    return new IvaRate(DEFAULT_IVA_BPS);
  }

  /** Desglosa un total con IVA incluido. subtotal + iva == total, al centavo. */
  split(total: Money): { subtotal: Money; iva: Money } {
    const { subtotalCents, ivaCents } = splitIva(total.cents, this.bps);
    return { subtotal: Money.of(subtotalCents), iva: Money.of(ivaCents) };
  }

  label(): string {
    return formatIvaPercent(this.bps);
  }
}
