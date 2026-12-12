import type { MediaKind } from "@/db/schema";
import { ValidationError } from "./errors";

export type ProductMediaProps = {
  id: number;
  productId: number;
  kind: MediaKind;
  url: string;
  posterUrl: string | null;
  alt: string;
  sort: number;
  createdAt?: Date;
};

const isHttps = (u: string) => {
  try {
    return new URL(u).protocol === "https:";
  } catch {
    return false;
  }
};

/** Foto o video de la página pública de un producto. */
export class ProductMedia {
  readonly id: number;
  readonly productId: number;
  readonly kind: MediaKind;
  readonly url: string;
  readonly posterUrl: string | null;
  readonly alt: string;
  readonly sort: number;
  readonly createdAt?: Date;

  constructor(p: ProductMediaProps) {
    if (!isHttps(p.url)) throw new ValidationError("El medio necesita una URL https");
    if (p.posterUrl !== null && !isHttps(p.posterUrl)) throw new ValidationError("El póster necesita una URL https");
    if (p.kind === "imagen" && p.posterUrl !== null) throw new ValidationError("Solo los videos llevan póster");
    this.id = p.id;
    this.productId = p.productId;
    this.kind = p.kind;
    this.url = p.url;
    this.posterUrl = p.posterUrl;
    this.alt = p.alt.trim();
    this.sort = p.sort;
    this.createdAt = p.createdAt;
  }

  get isVideo() {
    return this.kind === "video";
  }

  /** Imagen que representa al medio: el póster del video o la foto misma. */
  get thumbnailUrl(): string | null {
    return this.isVideo ? this.posterUrl : this.url;
  }

  toJSON() {
    return {
      id: this.id,
      productId: this.productId,
      kind: this.kind,
      url: this.url,
      posterUrl: this.posterUrl,
      alt: this.alt,
      sort: this.sort,
      createdAt: this.createdAt,
    };
  }
}
