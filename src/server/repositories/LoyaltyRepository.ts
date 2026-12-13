import { and, count, desc, eq, max, ne, sql, sum, type SQL } from "drizzle-orm";
import { customers, invoices, loyaltyRedemptions, users } from "@/db/schema";
import { FINAL_CONSUMER_ID, type LoyaltyAccountProps } from "@/domain";
import { DrizzleRepository } from "./DrizzleRepository";

export type NewRedemption = { customerId: number; redeemedBy: number; thresholdCents: number; note: string | null; at: Date };
export type RedemptionRow = {
  id: number;
  customerId: number;
  customerName: string;
  customerIdNumber: string;
  redeemedByName: string;
  thresholdCents: number;
  note: string | null;
  createdAt: Date;
};

export interface LoyaltyRepository {
  /** Clientes identificados (nunca Consumidor final) con al menos una factura pagada o un canje. */
  listAccounts(): Promise<LoyaltyAccountProps[]>;
  /** Cuenta de un cliente por cédula/RUC; null si no existe o es Consumidor final. */
  findByIdNumber(idNumber: string): Promise<LoyaltyAccountProps | null>;
  findByCustomerId(customerId: number): Promise<LoyaltyAccountProps | null>;
  addRedemption(r: NewRedemption): Promise<number>;
  recentRedemptions(limit: number): Promise<RedemptionRow[]>;
}

export class DrizzleLoyaltyRepository extends DrizzleRepository implements LoyaltyRepository {
  private async accounts(where: SQL | undefined): Promise<LoyaltyAccountProps[]> {
    const spent = this.db
      .select({
        customerId: invoices.customerId,
        spentCents: sum(invoices.totalCents).as("spent_cents"),
        invoiceCount: count().as("invoice_count"),
        lastAt: max(invoices.createdAt).as("last_at"),
      })
      .from(invoices)
      .where(eq(invoices.status, "pagada"))
      .groupBy(invoices.customerId)
      .as("spent");
    const used = this.db
      .select({ customerId: loyaltyRedemptions.customerId, redeemed: count().as("redeemed") })
      .from(loyaltyRedemptions)
      .groupBy(loyaltyRedemptions.customerId)
      .as("used");

    const rows = await this.db
      .select({
        customerId: customers.id,
        idNumber: customers.idNumber,
        name: customers.name,
        spentCents: sql<number>`coalesce(${spent.spentCents}, 0)`,
        invoiceCount: sql<number>`coalesce(${spent.invoiceCount}, 0)`,
        lastAt: spent.lastAt,
        redeemed: sql<number>`coalesce(${used.redeemed}, 0)`,
      })
      .from(customers)
      .leftJoin(spent, eq(spent.customerId, customers.id))
      .leftJoin(used, eq(used.customerId, customers.id))
      .where(and(ne(customers.idNumber, FINAL_CONSUMER_ID), where))
      .orderBy(desc(sql`coalesce(${spent.spentCents}, 0)`), customers.name);

    return rows.map((r) => ({
      customerId: r.customerId,
      idNumber: r.idNumber,
      name: r.name,
      spentCents: Number(r.spentCents),
      invoiceCount: Number(r.invoiceCount),
      redeemed: Number(r.redeemed),
      // max() sobre un timestamp llega como número desde la subconsulta.
      lastPurchaseAt: r.lastAt == null ? null : new Date(Number(r.lastAt)),
    }));
  }

  async listAccounts() {
    const all = await this.accounts(undefined);
    return all.filter((a) => a.invoiceCount > 0 || a.redeemed > 0);
  }

  async findByIdNumber(idNumber: string) {
    const [row] = await this.accounts(eq(customers.idNumber, idNumber));
    return row ?? null;
  }

  async findByCustomerId(customerId: number) {
    const [row] = await this.accounts(eq(customers.id, customerId));
    return row ?? null;
  }

  async addRedemption(r: NewRedemption) {
    const [row] = await this.db
      .insert(loyaltyRedemptions)
      .values({ customerId: r.customerId, redeemedBy: r.redeemedBy, thresholdCents: r.thresholdCents, note: r.note, createdAt: r.at })
      .returning({ id: loyaltyRedemptions.id });
    return row.id;
  }

  async recentRedemptions(limit: number) {
    return this.db
      .select({
        id: loyaltyRedemptions.id,
        customerId: loyaltyRedemptions.customerId,
        customerName: customers.name,
        customerIdNumber: customers.idNumber,
        redeemedByName: users.name,
        thresholdCents: loyaltyRedemptions.thresholdCents,
        note: loyaltyRedemptions.note,
        createdAt: loyaltyRedemptions.createdAt,
      })
      .from(loyaltyRedemptions)
      .innerJoin(customers, eq(customers.id, loyaltyRedemptions.customerId))
      .innerJoin(users, eq(users.id, loyaltyRedemptions.redeemedBy))
      .orderBy(desc(loyaltyRedemptions.createdAt), desc(loyaltyRedemptions.id))
      .limit(limit);
  }
}
