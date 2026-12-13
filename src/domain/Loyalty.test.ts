import { describe, expect, it } from "vitest";
import { LoyaltyAccount, NoRewardAvailableError, ValidationError } from "./index";

const props = (spentCents: number, redeemed = 0) => ({
  customerId: 1,
  idNumber: "1700000001",
  name: "Cliente Prueba",
  spentCents,
  invoiceCount: 1,
  redeemed,
  lastPurchaseAt: null,
});

describe("LoyaltyAccount", () => {
  it("calcula ganados, disponibles y lo que falta", () => {
    const a = new LoyaltyAccount(props(4550, 1), 2000);
    expect([a.earned, a.available, a.progressCents, a.remainingCents]).toEqual([2, 1, 550, 1450]);
  });

  it("justo en la meta: un helado y la barra vuelve a cero", () => {
    const a = new LoyaltyAccount(props(2000), 2000);
    expect([a.earned, a.available, a.progressCents, a.remainingCents]).toEqual([1, 1, 0, 2000]);
  });

  it("si se sube la meta, lo disponible no queda negativo y no deja canjear", () => {
    const a = new LoyaltyAccount(props(3000, 1), 5000);
    expect(a.available).toBe(0);
    expect(() => a.assertCanRedeem()).toThrow(NoRewardAvailableError);
  });

  it("rechaza metas fuera de rango o con fracciones", () => {
    for (const bad of [0, 99, 100_001, 150.5]) expect(() => new LoyaltyAccount(props(0), bad)).toThrow(ValidationError);
  });
});
