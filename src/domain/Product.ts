import type { CategoryKind } from "@/db/schema";
import { ValidationError } from "./errors";
import { Money } from "./Money";

export type ProductProps = {
  id: number;
  categoryId: number;
  categoryKind?: CategoryKind;
  name: string;
  description: string;
  price: Money;
  imageUrl: string | null;
  layerColor: string | null;
  active: boolean;
  featured: boolean;
  updatedAt?: Date;
};

const HEX = /^#[0-9a-fA-F]{6}$/;

/** Producto del catálogo. Su precio INCLUYE IVA. Se desactiva, nunca se borra. */
export class Product {
  readonly id: number;
  readonly categoryId: number;
  readonly categoryKind?: CategoryKind;
  readonly name: string;
  readonly description: string;
  readonly price: Money;
  readonly imageUrl: string | null;
  readonly layerColor: string | null;
  readonly active: boolean;
  readonly featured: boolean;
  readonly updatedAt?: Date;

  constructor(props: ProductProps) {
    if (props.name.trim() === "") throw new ValidationError("El producto necesita nombre");
    if (props.layerColor !== null && !HEX.test(props.layerColor)) {
      throw new ValidationError(`Color de capa inválido: ${props.layerColor}`);
    }
    this.id = props.id;
    this.categoryId = props.categoryId;
    this.categoryKind = props.categoryKind;
    this.name = props.name.trim();
    this.description = props.description;
    this.price = props.price;
    this.imageUrl = props.imageUrl;
    this.layerColor = props.layerColor;
    this.active = props.active;
    this.featured = props.featured;
    this.updatedAt = props.updatedAt;
  }

  /** Lanza si el producto no se puede vender (inactivo). */
  assertSellable(): void {
    if (!this.active) throw new ValidationError(`${this.name} no está disponible`);
  }

  toJSON() {
    return {
      id: this.id,
      categoryId: this.categoryId,
      categoryKind: this.categoryKind,
      name: this.name,
      description: this.description,
      priceCents: this.price.cents,
      imageUrl: this.imageUrl,
      layerColor: this.layerColor,
      active: this.active,
      featured: this.featured,
      updatedAt: this.updatedAt,
    };
  }
}
