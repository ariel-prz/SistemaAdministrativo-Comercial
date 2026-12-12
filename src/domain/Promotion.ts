import { ValidationError } from "./errors";

export type PromotionProps = {
  id: number;
  title: string;
  description: string;
  imageUrl: string | null;
  active: boolean;
  startsAt: Date | null;
  endsAt: Date | null;
};

/**
 * Promoción del sitio público. Se muestra si está activa y `now` cae dentro
 * de su vigencia; una fecha vacía significa "sin límite" por ese lado.
 */
export class Promotion {
  readonly id: number;
  readonly title: string;
  readonly description: string;
  readonly imageUrl: string | null;
  readonly active: boolean;
  readonly startsAt: Date | null;
  readonly endsAt: Date | null;

  constructor(props: PromotionProps) {
    Promotion.assertWindow(props.startsAt, props.endsAt);
    this.id = props.id;
    this.title = props.title;
    this.description = props.description;
    this.imageUrl = props.imageUrl;
    this.active = props.active;
    this.startsAt = props.startsAt;
    this.endsAt = props.endsAt;
  }

  /** La vigencia no puede terminar antes de empezar. */
  static assertWindow(startsAt: Date | null | undefined, endsAt: Date | null | undefined) {
    if (startsAt && endsAt && endsAt.getTime() < startsAt.getTime()) {
      throw new ValidationError("La promoción no puede terminar antes de empezar");
    }
  }

  isCurrent(now: Date): boolean {
    if (!this.active) return false;
    if (this.startsAt && now.getTime() < this.startsAt.getTime()) return false;
    if (this.endsAt && now.getTime() > this.endsAt.getTime()) return false;
    return true;
  }

  /** Estado legible para el panel: programada, vigente, vencida o pausada. */
  status(now: Date): "vigente" | "programada" | "vencida" | "pausada" {
    if (!this.active) return "pausada";
    if (this.startsAt && now.getTime() < this.startsAt.getTime()) return "programada";
    if (this.endsAt && now.getTime() > this.endsAt.getTime()) return "vencida";
    return "vigente";
  }

  toJSON() {
    return {
      id: this.id,
      title: this.title,
      description: this.description,
      imageUrl: this.imageUrl,
      active: this.active,
      startsAt: this.startsAt?.toISOString() ?? null,
      endsAt: this.endsAt?.toISOString() ?? null,
      status: this.status(new Date()),
    };
  }
}
