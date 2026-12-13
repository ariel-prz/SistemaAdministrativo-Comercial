import {
  CashRegisterClosedError,
  CashSession,
  CashSessionAlreadyOpenError,
  ConflictError,
  DEFAULT_OPENING_FLOAT_CENTS,
  Money,
  NotFoundError,
  type NewLedgerEntry,
} from "@/domain";
import type { Repositories, UnitOfWork } from "../repositories";

export type OpenCashCommand = { userId: number; openingFloatCents?: number };
export type CloseCashCommand = { userId: number; countedCashCents: number; note?: string | null };

/**
 * Apertura y cierre de caja (arqueo). Una caja para la tienda, un turno abierto a la vez.
 * Toda escritura pasa por la unidad de trabajo para quedar auditada.
 */
export class CashSessionService {
  constructor(
    private readonly repos: Repositories,
    private readonly uow: UnitOfWork,
    private readonly now: () => Date = () => new Date(),
  ) {}

  /** Turno abierto con su resumen en vivo, o null si la caja está cerrada. */
  async current() {
    const session = await this.repos.cashSessions.findOpen();
    if (!session) return null;
    return { session, summary: session.summarize(await this.repos.cashSessions.totals(session.id)) };
  }

  async open(cmd: OpenCashCommand) {
    const openingFloat = CashSession.assertOpeningFloat(cmd.openingFloatCents ?? DEFAULT_OPENING_FLOAT_CENTS);
    const id = await this.uow.run(async (tx) => {
      const existing = await tx.cashSessions.findOpen();
      if (existing) throw new CashSessionAlreadyOpenError(existing.id);
      return tx.cashSessions.open({ openedBy: cmd.userId, openedAt: this.now(), openingFloat });
    });
    return this.get(id);
  }

  /** Cierra el turno abierto con el efectivo contado. Totales y diferencia quedan congelados. */
  async close(cmd: CloseCashCommand) {
    const counted = Money.of(cmd.countedCashCents);
    const id = await this.uow.run(
      async (tx) => {
        const session = await tx.cashSessions.findOpen();
        if (!session) throw new CashRegisterClosedError();
        const totals = await tx.cashSessions.totals(session.id);
        const result = session.close(totals, { counted, closedBy: cmd.userId, closedAt: this.now(), note: cmd.note ?? null });
        const ok = await tx.cashSessions.close(session.id, result);
        if (!ok) throw new ConflictError("Esta caja ya fue cerrada");
        // Contabilidad: las ventas del turno y la diferencia entran al libro en la misma transacción.
        await tx.ledger.add(CashSessionService.closingEntries(session.id, result, cmd.userId));
        return session.id;
      },
      { reason: cmd.note?.trim() ? `Cierre de caja: ${cmd.note.trim()}` : "Cierre de caja" },
    );
    return this.get(id);
  }

  /** Filas del libro que deja un cierre: ventas por cuenta y sobrante o faltante. */
  static closingEntries(
    sessionId: number,
    r: { cashNet: Money; card: Money; transfer: Money; differenceCents: number; closedAt: Date },
    userId: number,
  ): NewLedgerEntry[] {
    const base = { occurredAt: r.closedAt, cashSessionId: sessionId, groupId: `caja-${sessionId}`, reversesId: null, userId };
    const rows: NewLedgerEntry[] = [];
    if (r.cashNet.cents > 0) rows.push({ ...base, account: "efectivo", kind: "ventas", amountCents: r.cashNet.cents, description: `Ventas en efectivo, caja #${sessionId}` });
    if (r.card.cents > 0) rows.push({ ...base, account: "banco", kind: "ventas", amountCents: r.card.cents, description: `Ventas con tarjeta, caja #${sessionId}` });
    if (r.transfer.cents > 0) rows.push({ ...base, account: "banco", kind: "ventas", amountCents: r.transfer.cents, description: `Ventas por transferencia, caja #${sessionId}` });
    if (r.differenceCents !== 0) {
      rows.push({
        ...base,
        account: "efectivo",
        kind: "diferencia_caja",
        amountCents: r.differenceCents,
        description: `${r.differenceCents > 0 ? "Sobrante" : "Faltante"} de caja #${sessionId}`,
      });
    }
    return rows;
  }

  async get(id: number): Promise<CashSession> {
    const session = await this.repos.cashSessions.findById(id);
    if (!session) throw new NotFoundError("Caja", id);
    return session;
  }

  listRecent(limit = 60) {
    return this.repos.cashSessions.listRecent(limit);
  }
}
