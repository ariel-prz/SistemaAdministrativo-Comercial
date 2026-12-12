/**
 * Un cambio de precio que más que duplica o deja en menos de la mitad el actual
 * suele ser un error de tipeo (un dígito de más o de menos): se pide confirmar.
 */
export function isSuspiciousPriceChange(currentCents: number, nextCents: number): boolean {
  if (currentCents <= 0 || nextCents === currentCents) return false;
  return nextCents > currentCents * 2 || nextCents * 2 < currentCents;
}

/** "+734 %" o "−56 %" respecto del precio actual. */
export function priceChangeLabel(currentCents: number, nextCents: number): string {
  const pct = Math.round(((nextCents - currentCents) / currentCents) * 100);
  return `${pct > 0 ? "+" : "−"}${Math.abs(pct)} %`;
}
