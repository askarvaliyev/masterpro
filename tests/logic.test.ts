import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { zonedToUtc, ymdInTz, hmInTz, periodRange, startOfWeekYmd, addMonthsYmd, weekdayIso } from "../src/lib/tz.ts";
import { grossProfit, marginPercent, remainingToPay, netPrice } from "../src/lib/money.ts";
import { normalizePhone, whatsappLink } from "../src/lib/phone.ts";
import { findConflict, overlaps, isOverlapDbError } from "../src/lib/scheduling.ts";
import { averageCheck, repeatRate, workingMinutes, loadPercent, groupByDay } from "../src/lib/analytics.ts";
import { daysUntilBirthday, classify } from "../src/lib/segments.ts";
import { effectivePlan, canAddClient } from "../src/lib/plans.ts";

const TZ = "Asia/Almaty"; // UTC+5

test("tz: локальное время -> UTC и обратно", () => {
  const d = zonedToUtc("2026-12-11", "10:00", TZ);
  assert.equal(d.toISOString(), "2026-12-11T05:00:00.000Z");
  assert.equal(ymdInTz(d, TZ), "2026-12-11");
  assert.equal(hmInTz(d, TZ), "10:00");
  // 23:30 UTC = 04:30 следующего дня в Алматы
  assert.equal(ymdInTz(new Date("2026-12-10T23:30:00Z"), TZ), "2026-12-11");
});

test("tz: недели и месяцы", () => {
  assert.equal(weekdayIso("2026-12-11"), 5); // пятница
  assert.equal(startOfWeekYmd("2026-12-11"), "2026-12-07");
  assert.equal(addMonthsYmd("2026-12-01", 1), "2027-01-01");
});

test("periodRange: today / week / month / custom", () => {
  const now = new Date("2026-12-11T08:00:00Z");
  const t = periodRange("today", TZ, undefined, now);
  assert.equal(t.startYmd, "2026-12-11");
  assert.equal(t.endYmd, "2026-12-12");
  assert.equal(t.start.toISOString(), "2026-12-10T19:00:00.000Z");
  const w = periodRange("week", TZ, undefined, now);
  assert.equal(w.startYmd, "2026-12-07");
  assert.equal(w.endYmd, "2026-12-14");
  const m = periodRange("month", TZ, undefined, now);
  assert.equal(m.startYmd, "2026-12-01");
  assert.equal(m.endYmd, "2027-01-01");
  const c = periodRange("custom", TZ, { from: "2026-12-05", to: "2026-12-01" }, now);
  assert.equal(c.startYmd, "2026-12-01");
  assert.equal(c.endYmd, "2026-12-06");
  assert.equal(periodRange("custom", TZ, {}, now).period, "month");
});

test("деньги: валовая прибыль, остаток, рентабельность", () => {
  assert.equal(grossProfit(8000, 1500), 6500);
  assert.equal(netPrice(8000, 1000), 7000);
  assert.equal(remainingToPay(8000, 1000, 2000), 5000);
  assert.equal(remainingToPay(8000, 1000, 9000), 0);
  assert.equal(marginPercent(30000, 100000), 30);
  assert.equal(marginPercent(10, 0), null);
});

test("телефон: нормализация и ссылка WhatsApp", () => {
  assert.equal(normalizePhone("8 (701) 123-45-67"), "+77011234567");
  assert.equal(normalizePhone("701 123 45 67"), "+77011234567");
  assert.equal(normalizePhone("+7 701 123 45 67"), "+77011234567");
  assert.equal(whatsappLink("87011234567", "Привет"), "https://wa.me/77011234567?text=%D0%9F%D1%80%D0%B8%D0%B2%D0%B5%D1%82");
});

test("запись: пересечения (полуоткрытые интервалы)", () => {
  const at = (h: number, m = 0) => new Date(Date.UTC(2026, 11, 11, h, m));
  assert.equal(overlaps(at(10), at(11), at(11), at(12)), false);
  assert.equal(overlaps(at(10), at(11), at(10, 30), at(11, 30)), true);
  const existing = [
    { id: "a", startAt: at(10), endAt: at(11), status: "CONFIRMED" },
    { id: "b", startAt: at(12), endAt: at(13), status: "CANCELLED" },
  ];
  assert.equal(findConflict(existing, at(10, 30), at(11, 30))?.id, "a");
  assert.equal(findConflict(existing, at(10, 30), at(11, 30), "a"), undefined); // редактирование самой себя
  assert.equal(findConflict(existing, at(12), at(13)), undefined); // отменённая не мешает
  assert.equal(isOverlapDbError(new Error('conflicting key value violates exclusion constraint "appointment_no_overlap"')), true);
  assert.equal(isOverlapDbError(new Error("other")), false);
});

test("аналитика: средний чек, повторные клиенты, загрузка", () => {
  assert.equal(averageCheck(30000, 4), 7500);
  assert.equal(averageCheck(100, 0), 0);
  assert.equal(repeatRate([1, 2, 3, 1]), 50);
  assert.equal(repeatRate([]), 0);
  const schedule = [1, 2, 3, 4, 5, 6, 7].map((weekday) => ({ weekday, isWorking: weekday <= 6, startTime: "10:00", endTime: "19:00" }));
  const breaks = [{ weekday: 1, startTime: "13:00", endTime: "14:00" }];
  // пн 2026-12-07: 9ч - 1ч перерыв = 480; вт: 540; вс (13-е) выходной
  assert.equal(workingMinutes(["2026-12-07", "2026-12-08", "2026-12-13"], schedule, breaks, []), 480 + 540);
  assert.equal(workingMinutes(["2026-12-08"], schedule, breaks, ["2026-12-08"]), 0);
  // пересекающиеся перерывы не вычитаются дважды: 13:00–14:00 и 13:30–14:30 = 90 мин; перерыв вне окна игнорируется
  const overlapBreaks = [
    { weekday: 2, startTime: "13:00", endTime: "14:00" },
    { weekday: 2, startTime: "13:30", endTime: "14:30" },
    { weekday: 2, startTime: "08:00", endTime: "09:00" },
  ];
  assert.equal(workingMinutes(["2026-12-08"], schedule, overlapBreaks, []), 540 - 90);
  assert.equal(loadPercent(510, 1020), 50);
  const byDay = groupByDay(
    [
      { date: new Date("2026-12-10T23:30:00Z"), amount: 1000 }, // 11-е в Алматы
      { date: new Date("2026-12-11T05:00:00Z"), amount: 500 },
      { date: new Date("2026-12-11T06:00:00Z"), amount: -200 }, // возврат
    ],
    TZ,
  );
  assert.equal(byDay.get("2026-12-11"), 1300);
});

test("сегменты: дни рождения и классификация", () => {
  assert.equal(daysUntilBirthday(new Date("1990-12-11T00:00:00Z"), "2026-12-11"), 0);
  assert.equal(daysUntilBirthday(new Date("1990-12-18T00:00:00Z"), "2026-12-11"), 7);
  assert.equal(daysUntilBirthday(new Date("1990-12-10T00:00:00Z"), "2026-12-11"), 364);
  assert.equal(daysUntilBirthday(new Date("1992-02-29T00:00:00Z"), "2027-02-28"), 0);
  const now = new Date("2026-12-11T08:00:00Z");
  const f = classify(
    { createdAt: new Date("2026-06-01T00:00:00Z"), lastVisitAt: new Date("2026-09-01T00:00:00Z"), birthday: null, completedVisits: 4 },
    now, 60, TZ,
  );
  assert.deepEqual(f, { isNew: false, isRegular: true, isInactive: true, birthdaySoon: false });
  const n = classify({ createdAt: new Date("2026-12-05T00:00:00Z"), lastVisitAt: null, birthday: null, completedVisits: 0 }, now, 60, TZ);
  assert.equal(n.isNew, true);
  assert.equal(n.isInactive, false);
});

test("тарифы: триал = PRO, истёкшая подписка = START, лимит клиентов", () => {
  const now = new Date("2026-12-11T00:00:00Z");
  const future = new Date("2026-12-20T00:00:00Z");
  const past = new Date("2026-12-01T00:00:00Z");
  assert.equal(effectivePlan({ plan: "PRO", status: "TRIAL", endDate: future }, now), "PRO");
  assert.equal(effectivePlan({ plan: "PRO", status: "TRIAL", endDate: past }, now), "START");
  assert.equal(effectivePlan({ plan: "START", status: "ACTIVE", endDate: future }, now), "START");
  assert.equal(effectivePlan({ plan: "PRO", status: "ACTIVE", endDate: future }, now), "PRO");
  assert.equal(effectivePlan({ plan: "PRO", status: "CANCELLED", endDate: future }, now), "START");
  assert.equal(canAddClient("START", 49), true);
  assert.equal(canAddClient("START", 50), false);
  assert.equal(canAddClient("PRO", 5000), true);
});

test("локализация: ключи ru и kk совпадают и не пустые", () => {
  const flat = (o: unknown, p = ""): string[] =>
    Object.entries(o as Record<string, unknown>).flatMap(([k, v]) =>
      typeof v === "object" && v ? flat(v, `${p}${k}.`) : [`${p}${k}`],
    );
  const ru = JSON.parse(readFileSync("src/i18n/messages/ru.json", "utf8"));
  const kk = JSON.parse(readFileSync("src/i18n/messages/kk.json", "utf8"));
  assert.deepEqual(flat(ru).sort(), flat(kk).sort());
  const empty = flat(ru).filter((k) => !k.split(".").reduce((o: any, s) => o?.[s], ru));
  assert.deepEqual(empty, []);
});
