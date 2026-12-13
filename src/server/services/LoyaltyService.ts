import { DEFAULT_LOYALTY_THRESHOLD_CENTS, LoyaltyAccount, NotFoundError } from "@/domain";
import type { Repositories, UnitOfWork } from "../repositories";

/** Clave en `settings` de la meta del programa de puntos (centavos, IVA incluido). */
export const LOYALTY_THRESHOLD_KEY = "loyalty_threshold_cents";

export type RedeemCommand = { customerId: number; userId: number; note?: string | null };

/**
 * Programa de puntos sin cuentas de usuario: cuenta lo gastado en facturas pagadas
 * a nombre de una cédula o RUC (nunca Consumidor final). Cada vez que lo acumulado
 * alcanza la meta, el cliente gana un helado gratis, que se canjea desde el panel.
 */
export class LoyaltyService {
  constructor(
    private readonly repos: Repositories,
    private readonly uow: UnitOfWork,
    private readonly now: () => Date = () => new Date(),
  ) {}

  async getThreshold(repos: Repositories = this.repos): Promise<number> {
    const raw = (await repos.settings.getAll())[LOYALTY_THRESHOLD_KEY];
    const n = raw === undefined ? NaN : Number(raw);
    return Number.isInteger(n) && n > 0 ? n : DEFAULT_LOYALTY_THRESHOLD_CENTS;
  }

  async setThreshold(cents: number): Promise<number> {
    LoyaltyAccount.assertThreshold(cents);
    await this.uow.run((tx) => tx.settings.set(LOYALTY_THRESHOLD_KEY, String(cents)));
    return cents;
  }

  /** Todo lo que muestra el panel: meta, clientes y últimos canjes. */
  async overview() {
    const [thresholdCents, accounts, redemptions] = await Promise.all([
      this.getThreshold(),
      this.repos.loyalty.listAccounts(),
      this.repos.loyalty.recentRedemptions(20),
    ]);
    return {
      thresholdCents,
      accounts: accounts.map((a) => new LoyaltyAccount(a, thresholdCents)),
      redemptions,
    };
  }

  /** Para la caja: estado del cliente por cédula/RUC. null si nunca ha facturado con datos. */
  async lookup(idNumber: string): Promise<LoyaltyAccount | null> {
    const [thresholdCents, props] = await Promise.all([this.getThreshold(), this.repos.loyalty.findByIdNumber(idNumber)]);
    return props ? new LoyaltyAccount(props, thresholdCents) : null;
  }

  /** Registra la entrega de un helado gratis. 409 sin_premio si no tiene uno disponible. */
  async redeem(cmd: RedeemCommand): Promise<LoyaltyAccount> {
    return this.uow.run(async (tx) => {
      const thresholdCents = await this.getThreshold(tx);
      const props = await tx.loyalty.findByCustomerId(cmd.customerId);
      if (!props) throw new NotFoundError("Cliente", cmd.customerId);
      const account = new LoyaltyAccount(props, thresholdCents);
      account.assertCanRedeem();
      await tx.loyalty.addRedemption({
        customerId: cmd.customerId,
        redeemedBy: cmd.userId,
        thresholdCents,
        note: cmd.note?.trim() || null,
        at: this.now(),
      });
      return new LoyaltyAccount({ ...props, redeemed: props.redeemed + 1 }, thresholdCents);
    });
  }
}
