/** Forma JSON de un turno de caja (ver cashSessionDTO en src/server/presenters.ts). */
export type CashSessionJSON = {
  id: number;
  status: "abierta" | "cerrada";
  openedBy: number;
  openedByName: string | null;
  openedAt: string;
  openingFloatCents: number;
  closedBy: number | null;
  closedByName: string | null;
  closedAt: string | null;
  note: string | null;
  summary: {
    salesCount: number;
    cashTenderedCents: number;
    changeGivenCents: number;
    cashNetCents: number;
    cardCents: number;
    transferCents: number;
    drawerMovementsCents: number;
    totalSalesCents: number;
    expectedCashCents: number;
  } | null;
  closing: {
    salesCount: number;
    cashNetCents: number;
    cardCents: number;
    transferCents: number;
    drawerMovementsCents: number;
    totalSalesCents: number;
    expectedCashCents: number;
    countedCashCents: number;
    differenceCents: number;
  } | null;
};

export type CurrentCash = { session: CashSessionJSON | null; defaultOpeningFloatCents: number };

const time = new Intl.DateTimeFormat("es-EC", { timeZone: "America/Guayaquil", hour: "2-digit", minute: "2-digit" });
const dateTime = new Intl.DateTimeFormat("es-EC", {
  timeZone: "America/Guayaquil",
  day: "2-digit",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
});

export const formatTime = (iso: string) => time.format(new Date(iso));
export const formatDateTime = (iso: string) => dateTime.format(new Date(iso));
