import { LocalCalendar } from "@/domain";
import type { Repositories } from "../repositories";
import { FLAVOR_PREFIX, type FlavorUsage } from "../repositories/DashboardRepository";

/** Gramos de una bola en las recetas del catálogo. Solo para mostrar una cifra aproximada. */
export const SCOOP_GRAMS = 90;

export type FlavorStat = { name: string; grams: number; scoops: number };

/**
 * "Helado del día": sabor más y menos vendido del período, para sugerir qué promocionar.
 * El más vendido solo existe si hubo ventas; el menos vendido puede tener 0 g.
 */
export function flavorOfTheDay(usage: FlavorUsage[]): { best: FlavorStat | null; worst: FlavorStat | null; ranking: FlavorStat[] } {
  const ranking = usage
    .map((u) => ({ name: u.name.slice(FLAVOR_PREFIX.length).trim() || u.name, grams: u.grams, scoops: Math.round(u.grams / SCOOP_GRAMS) }))
    .sort((a, b) => b.grams - a.grams || a.name.localeCompare(b.name, "es"));
  if (ranking.length === 0) return { best: null, worst: null, ranking };
  const best = ranking[0].grams > 0 ? ranking[0] : null;
  const worst = ranking.length > 1 ? ranking[ranking.length - 1] : null;
  return { best, worst: worst && worst !== best ? worst : null, ranking };
}

/** Cifras del panel. "Hoy" es el día de Ecuador, no el de UTC. */
export class DashboardService {
  constructor(
    private readonly repos: Repositories,
    private readonly calendar: LocalCalendar = LocalCalendar.ecuador(),
    private readonly now: () => Date = () => new Date(),
  ) {}

  async summary(days = 7) {
    const now = this.now();
    const today = this.calendar.dayRange(now);
    const week = this.calendar.lastDays(now, days);
    const [todaySales, byMethod, topProducts, daily, lowStock, flavors] = await Promise.all([
      this.repos.dashboard.salesSummary(today),
      this.repos.dashboard.byPaymentMethod(today),
      this.repos.dashboard.topProducts(week, 5),
      this.repos.dashboard.dailyTotals(week, this.calendar.utcOffsetMs),
      this.repos.dashboard.lowStockCount(),
      this.repos.dashboard.flavorUsage(week),
    ]);

    // Rellena con 0 los días sin ventas para que el gráfico no tenga huecos.
    const firstDay = this.calendar.dayNumber(week.from);
    const series = Array.from({ length: days }, (_, i) => {
      const day = firstDay + i;
      const hit = daily.find((d) => d.day === day);
      return { date: this.calendar.isoDate(day), totalCents: hit?.totalCents ?? 0, count: hit?.count ?? 0 };
    });

    return {
      today: {
        ...todaySales,
        averageTicketCents: todaySales.count > 0 ? Math.round(todaySales.totalCents / todaySales.count) : 0,
        byMethod,
      },
      last7Days: series,
      topProducts,
      lowStockCount: lowStock,
      flavorOfTheDay: flavorOfTheDay(flavors),
    };
  }
}
