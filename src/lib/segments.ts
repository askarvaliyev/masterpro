import { addDaysYmd, ymdInTz } from "./tz.ts";

export interface SegmentInput {
  createdAt: Date;
  lastVisitAt: Date | null;
  birthday: Date | null; // @db.Date => UTC-полночь
  completedVisits: number;
}

/** Дней до ближайшего дня рождения (0 = сегодня). 29 февраля в невисокосный год = 28 февраля. */
export function daysUntilBirthday(birthday: Date, todayYmd: string): number {
  const [ty, tm, td] = todayYmd.split("-").map(Number);
  const bm = birthday.getUTCMonth() + 1;
  const bd = birthday.getUTCDate();
  const occurrence = (year: number) => {
    let d = bd;
    if (bm === 2 && bd === 29) {
      const leap = (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
      if (!leap) d = 28;
    }
    return Date.UTC(year, bm - 1, d);
  };
  const today = Date.UTC(ty, tm - 1, td);
  let next = occurrence(ty);
  if (next < today) next = occurrence(ty + 1);
  return Math.round((next - today) / 86400000);
}

export interface SegmentFlags {
  isNew: boolean;
  isRegular: boolean;
  isInactive: boolean;
  birthdaySoon: boolean;
}

export function classify(c: SegmentInput, now: Date, inactiveDays: number, tz: string): SegmentFlags {
  const today = ymdInTz(now, tz);
  const newSince = addDaysYmd(today, -30);
  const inactiveBefore = addDaysYmd(today, -inactiveDays);
  const created = ymdInTz(c.createdAt, tz);
  const lastVisit = c.lastVisitAt ? ymdInTz(c.lastVisitAt, tz) : null;
  return {
    isNew: created >= newSince,
    isRegular: c.completedVisits >= 3,
    // неактивный: был хотя бы раз и давно не приходил, либо добавлен давно и ни разу не приходил
    isInactive: lastVisit ? lastVisit < inactiveBefore : created < inactiveBefore,
    birthdaySoon: c.birthday ? daysUntilBirthday(c.birthday, today) <= 7 : false,
  };
}
