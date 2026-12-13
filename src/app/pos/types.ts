export type PosProduct = {
  id: number;
  categoryId: number;
  name: string;
  priceCents: number;
  imageUrl: string | null;
  active: boolean;
};
export type PosCategory = { id: number; name: string; sort: number };
export type CartItem = { productId: number; qty: number };

export type Totals = {
  grossCents: number;
  discountCents: number;
  totalCents: number;
  subtotalCents: number;
  ivaCents: number;
  ivaBps: number;
  ivaLabel?: string;
};
export type QuoteLine = { productId: number; name: string; unitPriceCents: number; qty: number; lineTotalCents: number };
export type Quote = { lines: QuoteLine[]; totals: Totals };

export type PaymentInput =
  | { method: "efectivo"; tenderedCents: number }
  | { method: "tarjeta"; cardLast4: string }
  | { method: "transferencia"; reference: string };

export type CheckoutResult = {
  saleId: number;
  /** Turno del día y código del QR de seguimiento. */
  ticket?: { turn: number; code: string };
  invoice: { id: number; number: number; displayNumber: string; status: string };
  lines: QuoteLine[];
  totals: Totals;
  payment: {
    method: PaymentInput["method"];
    status: string;
    amountCents: number;
    tenderedCents: number | null;
    changeCents: number | null;
    reference: string | null;
    cardLast4: string | null;
  };
};

export type Shortage = { supplyId: number; name: string; required: number; available: number };
