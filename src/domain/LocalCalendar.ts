const DAY_MS = 24 * 60 * 60 * 1000;

export type DayRange = { from: Date; to: Date };

/**
 * Días del negocio en hora local. Vercel corre en UTC; Ecuador es UTC-5 sin horario de verano.
 * Un "día" va de 00:00 a 00:00 local, expresado en instantes UTC.
 */
export class LocalCalendar {
  constructor(readonly utcOffsetMs: number) {}

  static ecuador(): LocalCalendar {
    return new LocalCalendar(-5 * 60 * 60 * 1000);
  }

  /** Número de día local (días desde 1970-01-01 local). */
  dayNumber(instant: Date): number {
    return Math.floor((instant.getTime() + this.utcOffsetMs) / DAY_MS);
  }

  /** Rango [from, to) del día local que contiene `instant`. */
  dayRange(instant: Date): DayRange {
    const from = new Date(this.dayNumber(instant) * DAY_MS - this.utcOffsetMs);
    return { from, to: new Date(from.getTime() + DAY_MS) };
  }

  /** Rango de los últimos `days` días locales, incluido hoy. */
  lastDays(instant: Date, days: number): DayRange {
    const today = this.dayRange(instant);
    return { from: new Date(today.from.getTime() - (days - 1) * DAY_MS), to: today.to };
  }

  /** "2026-12-11" para un número de día local. */
  isoDate(dayNumber: number): string {
    return new Date(dayNumber * DAY_MS).toISOString().slice(0, 10);
  }
}
