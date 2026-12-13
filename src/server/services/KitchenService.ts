import { KitchenOrder, KitchenStatusConflictError, LocalCalendar, NotFoundError, type KitchenStatus } from "@/domain";
import type { Repositories, UnitOfWork } from "../repositories";

export type AdvanceKitchenCommand = { saleId: number; from: KitchenStatus; userId: number };

/**
 * Pantalla de cocina: cada venta pagada del día aparece como pedido "recibido"
 * y avanza a "en preparación" y luego a "despachado". Solo hacia adelante.
 */
export class KitchenService {
  constructor(
    private readonly repos: Repositories,
    private readonly uow: UnitOfWork,
    private readonly now: () => Date = () => new Date(),
    private readonly calendar: LocalCalendar = LocalCalendar.ecuador(),
  ) {}

  /** Pedidos pagados del día local (Ecuador), del más antiguo al más nuevo. */
  today() {
    return this.repos.kitchen.listForRange(this.calendar.dayRange(this.now()));
  }

  /** Avanza un paso. `from` es el estado que veía la pantalla: si ya cambió, 409. */
  async advance(cmd: AdvanceKitchenCommand): Promise<KitchenStatus> {
    return this.uow.run(async (tx) => {
      const current = await tx.kitchen.findStatus(cmd.saleId);
      if (!current) throw new NotFoundError("Pedido", cmd.saleId);
      const to = KitchenOrder.advance(current, cmd.from);
      const ok = await tx.kitchen.setStatus({ saleId: cmd.saleId, from: current, to, userId: cmd.userId, at: this.now() });
      if (!ok) throw new KitchenStatusConflictError((await tx.kitchen.findStatus(cmd.saleId)) ?? current);
      return to;
    });
  }
}
