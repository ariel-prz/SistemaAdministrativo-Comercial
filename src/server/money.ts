/**
 * Dinero e IVA. Todo en centavos enteros; nunca floats en cálculos.
 * Los precios del catálogo YA incluyen IVA: el IVA se desglosa del total.
 */

export const DEFAULT_IVA_BPS = 1500; // 15 %
const BPS_BASE = 10_000;

export class MoneyError extends Error {}

function assertCents(n: number, label: string): void {
  if (!Number.isSafeInteger(n) || n < 0) {
    throw new MoneyError(`${label} debe ser un entero de centavos >= 0 (recibido: ${n})`);
  }
}

export function assertIvaBps(bps: number): void {
  if (!Number.isInteger(bps) || bps < 0 || bps > BPS_BASE) {
    throw new MoneyError(`IVA inválido: ${bps} bps (rango 0 a 10000)`);
  }
}

/** División entera con redondeo half-up (para numeradores y denominadores >= 0). */
function divRound(numerator: number, denominator: number): number {
  return Math.floor((2 * numerator + denominator) / (2 * denominator));
}

export function lineTotal(unitPriceCents: number, qty: number): number {
  assertCents(unitPriceCents, "unitPriceCents");
  if (!Number.isInteger(qty) || qty <= 0) {
    throw new MoneyError(`Cantidad inválida: ${qty}`);
  }
  const total = unitPriceCents * qty;
  assertCents(total, "lineTotal");
  return total;
}

/**
 * Desglosa un total con IVA incluido.
 * subtotal = round(total * 10000 / (10000 + iva_bps)); iva = total - subtotal.
 * Así subtotal + iva == total siempre, al centavo.
 */
export function splitIva(totalCents: number, ivaBps: number) {
  assertCents(totalCents, "totalCents");
  assertIvaBps(ivaBps);
  const subtotalCents = divRound(totalCents * BPS_BASE, BPS_BASE + ivaBps);
  return { subtotalCents, ivaCents: totalCents - subtotalCents };
}

export type CartLine = { unitPriceCents: number; qty: number };

export type Totals = {
  grossCents: number; // suma de líneas, con IVA
  discountCents: number;
  totalCents: number; // lo que paga el cliente
  subtotalCents: number; // base imponible
  ivaBps: number;
  ivaCents: number;
  lines: { unitPriceCents: number; qty: number; lineTotalCents: number }[];
};

/** Totales de una venta. El descuento se aplica sobre el total con IVA. */
export function computeTotals(lines: CartLine[], ivaBps: number, discountCents = 0): Totals {
  if (lines.length === 0) throw new MoneyError("El carrito está vacío");
  assertCents(discountCents, "discountCents");
  const priced = lines.map((l) => ({
    unitPriceCents: l.unitPriceCents,
    qty: l.qty,
    lineTotalCents: lineTotal(l.unitPriceCents, l.qty),
  }));
  const grossCents = priced.reduce((acc, l) => acc + l.lineTotalCents, 0);
  if (discountCents > grossCents) {
    throw new MoneyError("El descuento no puede superar el total");
  }
  const totalCents = grossCents - discountCents;
  const { subtotalCents, ivaCents } = splitIva(totalCents, ivaBps);
  return { grossCents, discountCents, totalCents, subtotalCents, ivaBps, ivaCents, lines: priced };
}

/** Vuelto en efectivo. Lanza si lo recibido no cubre el total. */
export function cashChange(totalCents: number, tenderedCents: number): number {
  assertCents(totalCents, "totalCents");
  assertCents(tenderedCents, "tenderedCents");
  if (tenderedCents < totalCents) throw new MoneyError("El monto recibido no cubre el total");
  return tenderedCents - totalCents;
}

/**
 * Convierte texto de un formulario a centavos sin pasar por float.
 * Acepta "2", "2.5", "2,50", "$ 1.234,56", "1,234.56", "1.234.567".
 * Rechaza un único separador seguido de 3 dígitos ("3,755", "1.234"): es ambiguo y casi
 * siempre es un dígito de más en los decimales, no un separador de miles.
 */
export function parseToCents(input: string): number {
  const s = input.trim().replace(/^\$\s*/, "").replace(/\s/g, "");
  if (!/^[\d.,]+$/.test(s)) throw new MoneyError(`Monto inválido: "${input}"`);
  const lastSep = Math.max(s.lastIndexOf("."), s.lastIndexOf(","));
  let intPart = s;
  let fracPart = "";
  // Un separador seguido de 1 o 2 dígitos es decimal; el resto son miles.
  if (lastSep !== -1 && s.length - lastSep - 1 <= 2) {
    intPart = s.slice(0, lastSep);
    fracPart = s.slice(lastSep + 1);
  }
  // "3,755": ¿3,75 con un 5 de más o tres mil? No se adivina.
  if (fracPart === "" && /^\d{1,3}[.,]\d{3}$/.test(s)) {
    throw new MoneyError(`Usa máximo 2 decimales: "${input}"`);
  }
  // Si hay separadores de miles, deben agrupar de 3 en 3.
  if (/[.,]/.test(intPart) && !/^\d{1,3}([.,]\d{3})+$/.test(intPart)) {
    throw new MoneyError(`Monto inválido: "${input}"`);
  }
  intPart = intPart.replace(/[.,]/g, "");
  if (intPart === "") intPart = "0";
  if (!/^\d+$/.test(intPart) || !/^\d{0,2}$/.test(fracPart)) {
    throw new MoneyError(`Monto inválido: "${input}"`);
  }
  const cents = Number(intPart) * 100 + Number(fracPart.padEnd(2, "0"));
  assertCents(cents, "monto");
  return cents;
}

const usd = new Intl.NumberFormat("es-EC", {
  style: "currency",
  currency: "USD",
  minimumFractionDigits: 2,
});

/** Solo para mostrar en pantalla. */
export function formatUSD(cents: number): string {
  if (!Number.isSafeInteger(cents)) throw new MoneyError(`Centavos inválidos: ${cents}`);
  return usd.format(cents / 100);
}

/** 1500 -> "15 %" ; 1250 -> "12,5 %". */
export function formatIvaPercent(bps: number): string {
  assertIvaBps(bps);
  return `${(bps / 100).toLocaleString("es-EC", { maximumFractionDigits: 2 })} %`;
}

/** 123 -> "001-001-000000123" */
export function formatInvoiceNumber(n: number, establishment = "001", point = "001"): string {
  if (!Number.isSafeInteger(n) || n <= 0) throw new MoneyError(`Número de factura inválido: ${n}`);
  return `${establishment}-${point}-${String(n).padStart(9, "0")}`;
}
