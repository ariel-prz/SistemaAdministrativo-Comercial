import { and, desc, eq, gte, inArray, lt, sql, type SQL } from "drizzle-orm";
import { alias } from "drizzle-orm/sqlite-core";
import { ledgerEntries, users } from "@/db/schema";
import { LedgerEntry, type LedgerAccount, type LedgerKind, type NewLedgerEntry } from "@/domain";
import { DrizzleRepository } from "./DrizzleRepository";

export type LedgerFilter = { from?: Date; to?: Date; account?: LedgerAccount; limit?: number };
export type LedgerBalances = Record<LedgerAccount, number>;
export type LedgerPeriodTotal = { account: LedgerAccount; kind: LedgerKind; cents: number };

/** Clases de movimiento que cuentan para el cajón (las del cierre no, se calculan aparte). */
export const DRAWER_KINDS: LedgerKind[] = ["saldo_inicial", "ingreso_adicional", "pago_proveedor", "impuesto", "transferencia", "correccion"];

export interface LedgerRepository {
  add(entries: NewLedgerEntry[]): Promise<number[]>;
  findById(id: number): Promise<LedgerEntry | null>;
  findGroup(groupId: string): Promise<LedgerEntry[]>;
  /** Saldo actual de cada cuenta (suma de todo el libro), en centavos con signo. */
  balances(): Promise<LedgerBalances>;
  list(filter?: LedgerFilter): Promise<LedgerEntry[]>;
  periodTotals(filter: { from?: Date; to?: Date }): Promise<LedgerPeriodTotal[]>;
  /** Suma con signo de los movimientos manuales de efectivo que pasaron por el cajón del turno. */
  drawerMovements(cashSessionId: number): Promise<number>;
}

const reverser = alias(ledgerEntries, "reverser");

export class DrizzleLedgerRepository extends DrizzleRepository implements LedgerRepository {
  async add(entries: NewLedgerEntry[]) {
    if (entries.length === 0) return [];
    const rows = await this.db.insert(ledgerEntries).values(entries).returning({ id: ledgerEntries.id });
    return rows.map((r) => r.id);
  }

  private select() {
    return this.db
      .select({ e: ledgerEntries, userName: users.name, reversedById: reverser.id })
      .from(ledgerEntries)
      .leftJoin(users, eq(users.id, ledgerEntries.userId))
      .leftJoin(reverser, eq(reverser.reversesId, ledgerEntries.id));
  }

  private static toDomain(r: { e: typeof ledgerEntries.$inferSelect; userName: string | null; reversedById: number | null }) {
    return new LedgerEntry({ ...r.e, userName: r.userName, reversedById: r.reversedById });
  }

  async findById(id: number) {
    const [row] = await this.select().where(eq(ledgerEntries.id, id)).limit(1);
    return row ? DrizzleLedgerRepository.toDomain(row) : null;
  }

  async findGroup(groupId: string) {
    const rows = await this.select().where(eq(ledgerEntries.groupId, groupId)).orderBy(ledgerEntries.id);
    return rows.map(DrizzleLedgerRepository.toDomain);
  }

  async balances() {
    const rows = await this.db
      .select({ account: ledgerEntries.account, cents: sql<number>`coalesce(sum(${ledgerEntries.amountCents}), 0)` })
      .from(ledgerEntries)
      .groupBy(ledgerEntries.account);
    const out: LedgerBalances = { efectivo: 0, banco: 0 };
    for (const r of rows) out[r.account] = Number(r.cents);
    return out;
  }

  private where(f: LedgerFilter): SQL | undefined {
    const w: SQL[] = [];
    if (f.from) w.push(gte(ledgerEntries.occurredAt, f.from));
    if (f.to) w.push(lt(ledgerEntries.occurredAt, f.to));
    if (f.account) w.push(eq(ledgerEntries.account, f.account));
    return w.length ? and(...w) : undefined;
  }

  async list(f: LedgerFilter = {}) {
    const rows = await this.select()
      .where(this.where(f))
      .orderBy(desc(ledgerEntries.occurredAt), desc(ledgerEntries.id))
      .limit(Math.min(f.limit ?? 300, 1000));
    return rows.map(DrizzleLedgerRepository.toDomain);
  }

  async periodTotals(f: { from?: Date; to?: Date }) {
    const rows = await this.db
      .select({
        account: ledgerEntries.account,
        kind: ledgerEntries.kind,
        cents: sql<number>`coalesce(sum(${ledgerEntries.amountCents}), 0)`,
      })
      .from(ledgerEntries)
      .where(this.where(f))
      .groupBy(ledgerEntries.account, ledgerEntries.kind);
    return rows.map((r) => ({ account: r.account, kind: r.kind, cents: Number(r.cents) }));
  }

  async drawerMovements(cashSessionId: number) {
    const [row] = await this.db
      .select({ cents: sql<number>`coalesce(sum(${ledgerEntries.amountCents}), 0)` })
      .from(ledgerEntries)
      .where(
        and(
          eq(ledgerEntries.cashSessionId, cashSessionId),
          eq(ledgerEntries.account, "efectivo"),
          inArray(ledgerEntries.kind, DRAWER_KINDS),
        ),
      );
    return Number(row?.cents ?? 0);
  }
}
