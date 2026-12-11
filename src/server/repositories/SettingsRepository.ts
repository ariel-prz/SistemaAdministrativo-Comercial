import { eq } from "drizzle-orm";
import { settings } from "@/db/schema";
import { IvaRate } from "@/domain";
import { DrizzleRepository } from "./DrizzleRepository";

export interface SettingsRepository {
  getAll(): Promise<Record<string, string>>;
  getIvaRate(): Promise<IvaRate>;
  set(key: string, value: string): Promise<void>;
}

export class DrizzleSettingsRepository extends DrizzleRepository implements SettingsRepository {
  async getAll() {
    const rows = await this.db.select().from(settings);
    return Object.fromEntries(rows.map((r) => [r.key, r.value]));
  }

  async getIvaRate() {
    const [row] = await this.db.select().from(settings).where(eq(settings.key, "iva_bps"));
    return row ? IvaRate.fromBps(Number(row.value)) : IvaRate.default();
  }

  async set(key: string, value: string) {
    await this.db
      .insert(settings)
      .values({ key, value })
      .onConflictDoUpdate({ target: settings.key, set: { value } });
  }
}
