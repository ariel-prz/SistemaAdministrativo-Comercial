import { LocalCalendar } from "@/domain";
import type { Repositories } from "../repositories";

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
    const [todaySales, byMethod, topProducts, daily, lowStock] = await Promise.all([
      this.repos.dashboard.salesSummary(today),
      this.repos.dashboard.byPaymentMethod(today),
      this.repos.dashboard.topProducts(week, 5),
      this.repos.dashboard.dailyTotals(week, this.calendar.utcOffsetMs),
      this.repos.dashboard.lowStockCount(),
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
    };
  }
}
