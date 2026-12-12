/**
 * Las fechas de vigencia se eligen por día en hora de Ecuador (UTC-5, sin
 * horario de verano): empieza a las 00:00 y termina a las 23:59:59 del día.
 */
const OFFSET = "-05:00";

export const startOfDayIso = (day: string) => (day ? `${day}T00:00:00${OFFSET}` : null);
export const endOfDayIso = (day: string) => (day ? `${day}T23:59:59${OFFSET}` : null);

/** ISO → "YYYY-MM-DD" del día en Ecuador, para un <input type="date">. */
export function toDayInput(iso: string | null): string {
  if (!iso) return "";
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Guayaquil" }).format(new Date(iso));
}
