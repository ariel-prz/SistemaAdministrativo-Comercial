import { IvaRate } from "@/domain";
import type { Repositories } from "../repositories";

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
