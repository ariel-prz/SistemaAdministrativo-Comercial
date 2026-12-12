import { NotFoundError, Promotion, type PromotionProps } from "@/domain";
import type { PromotionInput, Repositories } from "../repositories";

/** Promociones: el admin las gestiona, el sitio público ve solo las vigentes. */
export class PromotionService {
  constructor(
    private readonly repos: Repositories,
    private readonly now: () => Date = () => new Date(),
  ) {}

  /** Activas y dentro de su vigencia en este momento. */
  async listCurrent(): Promise<Promotion[]> {
    const now = this.now();
    const active = await this.repos.promotions.list({ onlyActive: true });
    return active.filter((p) => p.isCurrent(now));
  }

  listAll(): Promise<Promotion[]> {
    return this.repos.promotions.list();
  }

  async get(id: number): Promise<Promotion> {
    const promo = await this.repos.promotions.findById(id);
    if (!promo) throw new NotFoundError("Promoción", id);
    return promo;
  }

  async create(input: PromotionInput): Promise<Promotion> {
    Promotion.assertWindow(input.startsAt, input.endsAt);
    return this.repos.promotions.create(input);
  }

  async update(id: number, input: Partial<PromotionInput>): Promise<Promotion> {
    const current = await this.get(id);
    // Valida la vigencia resultante, combinando lo nuevo con lo que ya había.
    const merged: PromotionProps = { ...current, ...input } as PromotionProps;
    Promotion.assertWindow(merged.startsAt, merged.endsAt);
    return (await this.repos.promotions.update(id, input))!;
  }

  async remove(id: number): Promise<void> {
    const ok = await this.repos.promotions.delete(id);
    if (!ok) throw new NotFoundError("Promoción", id);
  }
}
