// Работа с часовыми поясами без внешних библиотек (только Intl).
// Все даты в БД хранятся в UTC; "день" всегда считается в часовом поясе мастера.

export function tzOffsetMs(utcMs: number, tz: string): number {
  const dtf = new Intl.DateTimeFormat("en-US", {
    timeZone: tz,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
  const p: Record<string, string> = {};
  for (const part of dtf.formatToParts(new Date(utcMs))) p[part.type] = part.value;
  const asUtc = Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute, +p.second);
  return asUtc - Math.floor(utcMs / 1000) * 1000;
}

/** "yyyy-MM-dd" момента времени в часовом поясе tz */
export function ymdInTz(date: Date, tz: string): string {
  const off = tzOffsetMs(date.getTime(), tz);
  return new Date(date.getTime() + off).toISOString().slice(0, 10);
}

/** "HH:mm" момента времени в часовом поясе tz */
export function hmInTz(date: Date, tz: string): string {
  const off = tzOffsetMs(date.getTime(), tz);
  return new Date(date.getTime() + off).toISOString().slice(11, 16);
}

/** Локальные дата и время в поясе tz -> момент UTC */
export function zonedToUtc(ymd: string, hm: string, tz: string): Date {
  const [y, m, d] = ymd.split("-").map(Number);
  const [h, mi] = hm.split(":").map(Number);
  const guess = Date.UTC(y, m - 1, d, h, mi);
  let ts = guess - tzOffsetMs(guess, tz);
  ts = guess - tzOffsetMs(ts, tz);
  return new Date(ts);
}

export function addDaysYmd(ymd: string, n: number): string {
  const d = new Date(`${ymd}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/** ISO-день недели: 1 = понедельник ... 7 = воскресенье */
export function weekdayIso(ymd: string): number {
  const d = new Date(`${ymd}T00:00:00Z`).getUTCDay();
  return d === 0 ? 7 : d;
}

export function startOfWeekYmd(ymd: string): string {
  return addDaysYmd(ymd, -(weekdayIso(ymd) - 1));
}

export function startOfMonthYmd(ymd: string): string {
  return `${ymd.slice(0, 7)}-01`;
}

export function addMonthsYmd(ymd: string, n: number): string {
  const [y, m] = ymd.split("-").map(Number);
  const d = new Date(Date.UTC(y, m - 1 + n, 1));
  return d.toISOString().slice(0, 10);
}

export function daysBetween(startYmd: string, endExclusiveYmd: string): string[] {
  const out: string[] = [];
  for (let d = startYmd; d < endExclusiveYmd && out.length < 400; d = addDaysYmd(d, 1)) out.push(d);
  return out;
}

export function ymdToDate(ymd: string): Date {
  return new Date(`${ymd}T00:00:00Z`);
}

export type PeriodKey = "today" | "week" | "month" | "custom";

export interface PeriodRange {
  period: PeriodKey;
  startYmd: string;
  endYmd: string; // исключительно
  start: Date; // UTC
  end: Date; // UTC, исключительно
}

const YMD = /^\d{4}-\d{2}-\d{2}$/;

export function periodRange(
  period: string | undefined,
  tz: string,
  custom?: { from?: string; to?: string },
  now: Date = new Date(),
): PeriodRange {
  const today = ymdInTz(now, tz);
  let key: PeriodKey = period === "today" || period === "week" || period === "custom" ? period : "month";
  let startYmd: string;
  let endYmd: string;
  if (key === "today") {
    startYmd = today;
    endYmd = addDaysYmd(today, 1);
  } else if (key === "week") {
    startYmd = startOfWeekYmd(today);
    endYmd = addDaysYmd(startYmd, 7);
  } else if (key === "custom" && custom?.from && custom?.to && YMD.test(custom.from) && YMD.test(custom.to)) {
    let a = custom.from;
    let b = custom.to;
    if (b < a) [a, b] = [b, a];
    startYmd = a;
    endYmd = addDaysYmd(b, 1);
    if (daysBetween(startYmd, endYmd).length >= 366) endYmd = addDaysYmd(startYmd, 366);
  } else {
    key = key === "custom" ? "month" : key;
    startYmd = startOfMonthYmd(today);
    endYmd = addMonthsYmd(startYmd, 1);
  }
  return {
    period: key,
    startYmd,
    endYmd,
    start: zonedToUtc(startYmd, "00:00", tz),
    end: zonedToUtc(endYmd, "00:00", tz),
  };
}

/** "2026-12-11" -> "11.12.2026" */
export function formatYmd(ymd: string): string {
  const [y, m, d] = ymd.split("-");
  return `${d}.${m}.${y}`;
}

/** Момент для выбранного дня: сегодня — текущее время, иначе полдень этого дня (для платежей и учёта по дням) */
export function momentForDay(ymd: string, tz: string, now: Date = new Date()): Date {
  return ymd === ymdInTz(now, tz) ? now : zonedToUtc(ymd, "12:00", tz);
}
