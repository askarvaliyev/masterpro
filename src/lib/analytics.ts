import { addDaysYmd, weekdayIso, ymdInTz } from "./tz.ts";

export function sum(values: number[]): number {
  return values.reduce((a, b) => a + b, 0);
}

/** Средний чек = выручка по записям / число завершённых платных посещений */
export function averageCheck(appointmentRevenue: number, paidVisits: number): number {
  if (paidVisits <= 0) return 0;
  return Math.round(appointmentRevenue / paidVisits);
}

/** Доля клиентов, у которых более одного завершённого посещения, % */
export function repeatRate(completedVisitsPerClient: number[]): number {
  if (completedVisitsPerClient.length === 0) return 0;
  const repeat = completedVisitsPerClient.filter((n) => n > 1).length;
  return Math.round((repeat / completedVisitsPerClient.length) * 1000) / 10;
}

export function hmToMin(hm: string): number {
  const [h, m] = hm.split(":").map(Number);
  return h * 60 + m;
}

export interface WorkDayRow {
  weekday: number;
  isWorking: boolean;
  startTime: string;
  endTime: string;
}
export interface BreakRow {
  weekday: number;
  startTime: string;
  endTime: string;
}

/** Рабочие минуты за набор дней с учётом графика, перерывов и выходных */
export function workingMinutes(days: string[], schedule: WorkDayRow[], breaks: BreakRow[], daysOff: string[]): number {
  const off = new Set(daysOff);
  let total = 0;
  for (const ymd of days) {
    if (off.has(ymd)) continue;
    const wd = weekdayIso(ymd);
    const row = schedule.find((s) => s.weekday === wd);
    if (!row || !row.isWorking) continue;
    const dayStart = hmToMin(row.startTime);
    const dayEnd = hmToMin(row.endTime);
    // перерывы обрезаются по рабочему окну и объединяются, чтобы пересекающиеся не вычитались дважды
    const intervals = breaks
      .filter((b) => b.weekday === wd)
      .map((b) => [Math.max(dayStart, hmToMin(b.startTime)), Math.min(dayEnd, hmToMin(b.endTime))] as [number, number])
      .filter(([s, e]) => e > s)
      .sort((x, y) => x[0] - y[0]);
    let breakTotal = 0;
    let curS = -1;
    let curE = -1;
    for (const [s, e] of intervals) {
      if (s > curE) {
        if (curE > curS) breakTotal += curE - curS;
        curS = s;
        curE = e;
      } else curE = Math.max(curE, e);
    }
    if (curE > curS) breakTotal += curE - curS;
    const minutes = dayEnd - dayStart - breakTotal;
    total += Math.max(0, minutes);
  }
  return total;
}

export function loadPercent(bookedMinutes: number, workMinutes: number): number {
  if (workMinutes <= 0) return 0;
  return Math.round((bookedMinutes / workMinutes) * 1000) / 10;
}

/** Суммы по дням (ключ — yyyy-MM-dd в поясе мастера) */
export function groupByDay(rows: { date: Date; amount: number }[], tz: string): Map<string, number> {
  const map = new Map<string, number>();
  for (const r of rows) {
    const key = ymdInTz(r.date, tz);
    map.set(key, (map.get(key) ?? 0) + r.amount);
  }
  return map;
}

export function seriesForDays(days: string[], byDay: Map<string, number>): { label: string; value: number }[] {
  return days.map((d) => ({ label: d, value: byDay.get(d) ?? 0 }));
}

export { addDaysYmd };
