import type { SupplyUnit } from "@/db/schema";

export type SupplyProps = {
  id: number;
  name: string;
  unit: SupplyUnit;
  stockQty: number;
  minQty: number;
  active: boolean;
};

/** Insumo de inventario. Cantidades enteras en g, ml o unidad. */
export class Supply {
  readonly id: number;
  readonly name: string;
  readonly unit: SupplyUnit;
  readonly stockQty: number;
  readonly minQty: number;
  readonly active: boolean;

  constructor(props: SupplyProps) {
    this.id = props.id;
    this.name = props.name;
    this.unit = props.unit;
    this.stockQty = props.stockQty;
    this.minQty = props.minQty;
    this.active = props.active;
  }

  isLow(): boolean {
    return this.stockQty <= this.minQty;
  }

  canCover(qty: number): boolean {
    return this.stockQty >= qty;
  }

  toJSON() {
    return { ...this, low: this.isLow() };
  }
}
