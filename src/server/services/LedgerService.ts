import { randomUUID } from "node:crypto";
import {
  CashSession,
  ConflictError,
  LedgerEntry,
  LocalCalendar,
  Money,
  NotFoundError,
  ValidationError,
  type LedgerAccount,
  type ManualKind,
  type NewLedgerEntry,
} from "@/domain";
import type { Repositories, UnitOfWork } from "../repositories";

export type RecordMovementCommand =
  | {
      kind: ManualKind;
      account: LedgerAccount;
      amountCents: number;
      description: string;
      /** YYYY-MM-DD local. Sin fecha: ahora. */
      date?: string;
      /** Solo efectivo: la plata entra o sale del cajón de la caja abierta. */
      fromDrawer?: boolean;
      userId: number;
    }
  | {
      kind: "transferencia";
      from: LedgerAccount;
      amountCents: number;
      description: string;
      date?: string;
      fromDrawer?: boolean;
      userId: number;
    };

/**
 * Contabilidad (tesorería): cuánto hay en efectivo y en el banco, y por qué.
 * Las ventas entran solas al cerrar caja; el resto lo registra el admin.
 * Todo pasa por la unidad de trabajo para quedar auditado.
 */
export class LedgerService {
  constructor(
    private readonly repos: Repositories,
    private readonly uow: UnitOfWork,
    private readonly now: () => Date = () => new Date(),
    private readonly calendar = LocalCalendar.ecuador(),
  ) {}

  /** Fecha local YYYY-MM-DD a un instante: ahora si es hoy, mediodía local si es otro día. No acepta futuro. */
  occurredAt(date?: string): Date {
    const now = this.now();
    if (!date) return now;
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
    if (!m) throw new ValidationError("Fecha inválida");
    const noonUtc = Date.UTC(+m[1], +m[2] - 1, +m[3], 12) - this.calendar.utcOffsetMs;
    const day = this.calendar.dayRange(new Date(noonUtc));
    const today = this.calendar.dayRange(now);
    if (day.from.getTime() > today.from.getTime()) throw new ValidationError("La fecha no puede ser futura");
    return day.from.getTime() === today.from.getTime() ? now : new Date(noonUtc);
  }

  async record(cmd: RecordMovementCommand): Promise<number[]> {
    const amount = Money.of(cmd.amountCents);
    const occurredAt = this.occurredAt(cmd.date);
    const touchesCash = cmd.kind === "transferencia" ? true : cmd.account === "efectivo";
    if (cmd.fromDrawer && !touchesCash) throw new ValidationError("Solo el efectivo puede pasar por el cajón");

    return this.uow.run(async (tx) => {
      let sessionId: number | null = null;
      if (cmd.fromDrawer) {
        const open = await tx.cashSessions.findOpen();
        if (!open) throw new ConflictError("No hay caja abierta: desmarca \"del cajón\" o abre la caja");
        sessionId = open.id;
      }
      const rows: NewLedgerEntry[] =
        cmd.kind === "transferencia"
          ? LedgerEntry.transfer({ from: cmd.from, amount, description: cmd.description, occurredAt, userId: cmd.userId, groupId: randomUUID(), cashSessionId: sessionId })
          : [LedgerEntry.manual({ kind: cmd.kind, account: cmd.account, amount, description: cmd.description, occurredAt, userId: cmd.userId, cashSessionId: sessionId })];
      const ids = await tx.ledger.add(rows);
      if (sessionId !== null) await this.assertDrawerCovers(tx, sessionId);
      return ids;
    });
  }

  /** Revierte un movimiento manual (y su pareja si es transferencia) con filas de corrección. */
  async reverse(id: number, reason: string, userId: number): Promise<number[]> {
    return this.uow.run(
      async (tx) => {
        const entry = await tx.ledger.findById(id);
        if (!entry) throw new NotFoundError("Movimiento", id);
        if (entry.isReversed) throw new ConflictError("Este movimiento ya fue corregido");
        const group = entry.props.kind === "transferencia" && entry.props.groupId ? await tx.ledger.findGroup(entry.props.groupId) : [entry];
        if (group.some((e) => e.isReversed)) throw new ConflictError("Este movimiento ya fue corregido");
        const open = await tx.cashSessions.findOpen();
        const groupId = group.length > 1 ? randomUUID() : null;
        const occurredAt = this.now();
        const ids = await tx.ledger.add(group.map((e) => e.reversal({ reason, userId, occurredAt, groupId, openSessionId: open?.id ?? null })));
        if (open) await this.assertDrawerCovers(tx, open.id);
        return ids;
      },
      { reason },
    );
  }

  /** Una salida del cajón no puede dejarlo en negativo. */
  private async assertDrawerCovers(tx: Repositories, sessionId: number) {
    const session = await tx.cashSessions.findById(sessionId);
    if (!session) return;
    CashSession.expectedCash(session.openingFloat, await tx.cashSessions.totals(sessionId));
  }

  /** Saldos actuales, movimientos del período y totales por tipo. */
  async overview(filter: { from?: Date; to?: Date; account?: LedgerAccount; limit?: number } = {}) {
    const [balances, entries, totals] = await Promise.all([
      this.repos.ledger.balances(),
      this.repos.ledger.list(filter),
      this.repos.ledger.periodTotals({ from: filter.from, to: filter.to }),
    ]);
    return { balances, entries, totals };
  }
}
