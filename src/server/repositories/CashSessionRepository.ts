import { alias } from "drizzle-orm/sqlite-core";
import { and, desc, eq, sql } from "drizzle-orm";
import { cashSessions, paymentAttempts, sales, users } from "@/db/schema";
import { CashSession, Money, type CashSessionTotals } from "@/domain";
import { DrizzleRepository } from "./DrizzleRepository";
import { DrizzleLedgerRepository } from "./LedgerRepository";

export type CashSessionClose = {
  closedBy: number;
  closedAt: Date;
  salesCount: number;
  cashNet: Money;
  card: Money;
  transfer: Money;
  drawerMovementsCents: number;
  expectedCash: Money;
  counted: Money;
  differenceCents: number;
  note: string | null;
};

export interface CashSessionRepository {
  /** El turno abierto, si hay. */
  findOpen(): Promise<CashSession | null>;
  findById(id: number): Promise<CashSession | null>;
  open(input: { openedBy: number; openedAt: Date; openingFloat: Money }): Promise<number>;
  /** Cierra solo si sigue abierta (guarda contra doble cierre). Devuelve si cerró. */
  close(id: number, data: CashSessionClose): Promise<boolean>;
  /** Totales por método de las ventas no anuladas del turno. */
  totals(id: number): Promise<CashSessionTotals>;
  listRecent(limit: number): Promise<CashSession[]>;
}

const openedUser = alias(users, "opened_user");
const closedUser = alias(users, "closed_user");

type Row = typeof cashSessions.$inferSelect & { openedByName: string | null; closedByName: string | null };

function toDomain(r: Row): CashSession {
  const m = (c: number | null) => Money.of(c ?? 0);
  const closed = r.status === "cerrada";
  return new CashSession({
    id: r.id,
    status: r.status,
    openedBy: r.openedBy,
    openedByName: r.openedByName,
    openedAt: r.openedAt,
    openingFloat: Money.of(r.openingFloatCents),
    closedBy: r.closedBy,
    closedByName: r.closedByName,
    closedAt: r.closedAt,
    note: r.note,
    frozen: closed
      ? {
          salesCount: r.salesCount ?? 0,
          cashNet: m(r.cashSalesCents),
          card: m(r.cardSalesCents),
          transfer: m(r.transferSalesCents),
          drawerMovementsCents: r.drawerMovementsCents ?? 0,
          expectedCash: m(r.expectedCashCents),
          counted: m(r.countedCashCents),
          differenceCents: r.differenceCents ?? 0,
        }
      : null,
  });
}

export class DrizzleCashSessionRepository extends DrizzleRepository implements CashSessionRepository {
  private select() {
    return this.db
      .select({
        ...this.columns(),
        openedByName: openedUser.name,
        closedByName: closedUser.name,
      })
      .from(cashSessions)
      .leftJoin(openedUser, eq(openedUser.id, cashSessions.openedBy))
      .leftJoin(closedUser, eq(closedUser.id, cashSessions.closedBy));
  }

  private columns() {
    const c = cashSessions;
    return {
      id: c.id,
      status: c.status,
      openedBy: c.openedBy,
      openedAt: c.openedAt,
      openingFloatCents: c.openingFloatCents,
      closedBy: c.closedBy,
      closedAt: c.closedAt,
      salesCount: c.salesCount,
      cashSalesCents: c.cashSalesCents,
      cardSalesCents: c.cardSalesCents,
      transferSalesCents: c.transferSalesCents,
      drawerMovementsCents: c.drawerMovementsCents,
      expectedCashCents: c.expectedCashCents,
      countedCashCents: c.countedCashCents,
      differenceCents: c.differenceCents,
      note: c.note,
    };
  }

  async findOpen() {
    const [row] = await this.select().where(eq(cashSessions.status, "abierta")).limit(1);
    return row ? toDomain(row) : null;
  }

  async findById(id: number) {
    const [row] = await this.select().where(eq(cashSessions.id, id)).limit(1);
    return row ? toDomain(row) : null;
  }

  async open({ openedBy, openedAt, openingFloat }: { openedBy: number; openedAt: Date; openingFloat: Money }) {
    const [row] = await this.db
      .insert(cashSessions)
      .values({ openedBy, openedAt, openingFloatCents: openingFloat.cents, status: "abierta" })
      .returning({ id: cashSessions.id });
    return row.id;
  }

  async close(id: number, d: CashSessionClose) {
    const rows = await this.db
      .update(cashSessions)
      .set({
        status: "cerrada",
        closedBy: d.closedBy,
        closedAt: d.closedAt,
        salesCount: d.salesCount,
        cashSalesCents: d.cashNet.cents,
        cardSalesCents: d.card.cents,
        transferSalesCents: d.transfer.cents,
        drawerMovementsCents: d.drawerMovementsCents,
        expectedCashCents: d.expectedCash.cents,
        countedCashCents: d.counted.cents,
        differenceCents: d.differenceCents,
        note: d.note,
      })
      .where(and(eq(cashSessions.id, id), eq(cashSessions.status, "abierta")))
      .returning({ id: cashSessions.id });
    return rows.length > 0;
  }

  async totals(id: number): Promise<CashSessionTotals> {
    const p = paymentAttempts;
    const rows = await this.db
      .select({
        method: p.method,
        count: sql<number>`count(*)`,
        amount: sql<number>`coalesce(sum(${p.amountCents}), 0)`,
        tendered: sql<number>`coalesce(sum(coalesce(${p.tenderedCents}, ${p.amountCents})), 0)`,
        change: sql<number>`coalesce(sum(coalesce(${p.changeCents}, 0)), 0)`,
      })
      .from(p)
      .innerJoin(sales, eq(sales.id, p.saleId))
      .where(and(eq(sales.cashSessionId, id), eq(sales.status, "pagada"), eq(p.status, "aprobado")))
      .groupBy(p.method);
    const by = new Map(rows.map((r) => [r.method, r]));
    const cash = by.get("efectivo");
    return {
      salesCount: rows.reduce((a, r) => a + Number(r.count), 0),
      cashTendered: Money.of(Number(cash?.tendered ?? 0)),
      changeGiven: Money.of(Number(cash?.change ?? 0)),
      card: Money.of(Number(by.get("tarjeta")?.amount ?? 0)),
      transfer: Money.of(Number(by.get("transferencia")?.amount ?? 0)),
      drawerMovementsCents: await new DrizzleLedgerRepository(this.db).drawerMovements(id),
    };
  }

  async listRecent(limit: number) {
    const rows = await this.select().orderBy(desc(cashSessions.openedAt), desc(cashSessions.id)).limit(limit);
    return rows.map(toDomain);
  }
}
