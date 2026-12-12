import { IvaRate } from "@/domain";
import type { Repositories } from "../repositories";

export type BusinessInput = { name: string; tagline: string; address: string; ruc: string };

/** Ajustes del negocio: IVA configurable y datos del local para la factura. */
export class SettingsService {
  constructor(private readonly repos: Repositories) {}

  getIvaRate(): Promise<IvaRate> {
    return this.repos.settings.getIvaRate();
  }

  async setIvaRate(bps: number): Promise<IvaRate> {
    const rate = IvaRate.fromBps(bps); // valida el rango
    await this.repos.settings.set("iva_bps", String(rate.bps));
    return rate;
  }

  /** Datos del local que salen en la factura. */
  async setBusiness(input: BusinessInput) {
    const keys: Record<keyof BusinessInput, string> = {
      name: "business_name",
      tagline: "business_tagline",
      address: "business_address",
      ruc: "business_ruc",
    };
    for (const [field, key] of Object.entries(keys) as [keyof BusinessInput, string][]) {
      await this.repos.settings.set(key, input[field]);
    }
    return this.getBusiness();
  }

  async getBusiness() {
    const all = await this.repos.settings.getAll();
    return {
      name: all.business_name ?? "La Rosinelda",
      tagline: all.business_tagline ?? "",
      address: all.business_address ?? "",
      ruc: all.business_ruc ?? "",
    };
  }
}
