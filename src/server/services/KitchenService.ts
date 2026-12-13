import { KitchenOrder, KitchenStatusConflictError, LocalCalendar, NotFoundError, type KitchenStatus } from "@/domain";
import type { Repositories, UnitOfWork } from "../repositories";
import type { TrackingCodec } from "../TrackingCodec";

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
    private readonly codec?: TrackingCodec,
  ) {}

  private readonly dayOf = (paidAt: Date) => this.calendar.dayRange(paidAt);

  private requireCodec(): TrackingCodec {
    if (!this.codec) throw new Error("KitchenService sin TrackingCodec");
    return this.codec;
  }

  /** Turno y código del QR para el ticket de una venta. */
  async ticket(saleId: number): Promise<{ turn: number; code: string }> {
    const turn = await this.repos.kitchen.turnOf(saleId, this.dayOf);
    if (turn == null) throw new NotFoundError("Venta", saleId);
    return { turn, code: this.requireCodec().encode(saleId) };
  }

  /** Seguimiento público por código del QR. Código inválido o alterado = 404. */
  async track(code: string) {
    const saleId = this.requireCodec().decode(code);
    const tracking = saleId == null ? null : await this.repos.kitchen.findTracking(saleId, this.dayOf);
    if (!tracking) throw new NotFoundError("Pedido", "con ese código");
    return tracking;
  }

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
