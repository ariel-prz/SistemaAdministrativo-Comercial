/** "15", "12,5" o "12.5" → puntos básicos (1500, 1250). null si no es válido. */
export function percentToBps(text: string): number | null {
  const t = text.trim().replace(",", ".");
  if (!/^\d{1,3}(\.\d{1,2})?$/.test(t)) return null;
  const bps = Math.round(Number(t) * 100);
  return bps >= 0 && bps <= 10_000 ? bps : null;
}

export const bpsToPercentText = (bps: number) => (bps / 100).toLocaleString("es-EC", { maximumFractionDigits: 2 });
