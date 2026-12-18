import Link from "next/link";
import { db } from "@/lib/db";
import { groupByDay, loadPercent, repeatRate, seriesForDays, sum, workingMinutes } from "@/lib/analytics";
import { formatMoney } from "@/lib/money";
import { daysBetween, periodRange, ymdInTz, ymdToDate } from "@/lib/tz";
import { Bars, HBars, PageTitle, Stat } from "@/components/ui";
import { PeriodPicker } from "@/components/period-picker";
import { requireContext } from "@/server/session";
import { financeSummary, revenueBetween } from "@/server/stats";

export default async function DashboardPage({ searchParams }: { searchParams: Promise<{ period?: string; from?: string; to?: string }> }) {
  const sp = await searchParams;
  const { t, tz, businessId, currency, locale, plan } = await requireContext();
  const range = periodRange(sp.period, tz, { from: sp.from, to: sp.to });
  const days = daysBetween(range.startYmd, range.endYmd);
  const money = (n: number) => formatMoney(n, currency, locale);

  const today = periodRange("today", tz);
  const week = periodRange("week", tz);
  const month = periodRange("month", tz);

  const [fin, revToday, revWeek, revMonth, appts, newClients, schedule, breaks, daysOff] = await Promise.all([
    financeSummary({ businessId }, range),
    revenueBetween(businessId, today.start, today.end),
    revenueBetween(businessId, week.start, week.end),
    revenueBetween(businessId, month.start, month.end),
    db.appointment.findMany({
      where: { businessId, startAt: { gte: range.start, lt: range.end } },
      select: { status: true, clientId: true, startAt: true, endAt: true, service: { select: { name: true } } },
    }),
    db.client.count({ where: { businessId, createdAt: { gte: range.start, lt: range.end } } }),
    db.workDay.findMany({ where: { businessId } }),
    db.workBreak.findMany({ where: { businessId } }),
    db.dayOff.findMany({ where: { businessId, date: { gte: ymdToDate(range.startYmd), lt: ymdToDate(range.endYmd) } } }),
  ]);

  const active = appts.filter((a) => a.status !== "CANCELLED");
  const completed = appts.filter((a) => a.status === "COMPLETED");
  const clientIds = [...new Set(completed.map((a) => a.clientId))];

  // Повторные посещения: клиенты периода, у которых за всё время более одного завершённого визита
  const counts = clientIds.length
    ? await db.appointment.groupBy({ by: ["clientId"], where: { businessId, status: "COMPLETED", clientId: { in: clientIds } }, _count: { _all: true } })
    : [];
  const repeat = repeatRate(counts.map((c) => c._count._all));

  const revenueSeries = seriesForDays(days, groupByDay(fin.payments.map((p) => ({ date: p.paymentDate, amount: p.amount })), tz));
  const expenseMap = new Map<string, number>();
  for (const e of fin.expenses) {
    const k = e.date.toISOString().slice(0, 10);
    expenseMap.set(k, (expenseMap.get(k) ?? 0) + e.amount);
  }
  const expenseSeries = seriesForDays(days, expenseMap);

  const popularity = new Map<string, number>();
  for (const a of active) popularity.set(a.service.name, (popularity.get(a.service.name) ?? 0) + 1);
  const popularityData = [...popularity.entries()].map(([label, value]) => ({ label, value })).sort((x, y) => y.value - x.value).slice(0, 8);

  const bookedMinutes = sum(active.map((a) => Math.round((a.endAt.getTime() - a.startAt.getTime()) / 60000)));
  const workMinutes = workingMinutes(days, schedule, breaks, daysOff.map((d) => d.date.toISOString().slice(0, 10)));
  const load = loadPercent(bookedMinutes, workMinutes);

  const isPro = plan === "PRO";
  const lock = (
    <div className="card text-center text-sm text-slate-500">
      {t("plan.proOnly")} <Link href="/settings#subscription" className="text-accent">{t("plan.details")}</Link>
    </div>
  );

  return (
    <>
      <PageTitle>{t("nav.dashboard")}</PageTitle>

      <div className="mb-4 grid grid-cols-3 gap-3">
        <Stat label={t("dashboard.revToday")} value={money(revToday)} />
        <Stat label={t("dashboard.revWeek")} value={money(revWeek)} />
        <Stat label={t("dashboard.revMonth")} value={money(revMonth)} />
      </div>

      <PeriodPicker basePath="/dashboard" range={range} t={t} />

      <div className="mb-4 grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat label={t("dashboard.revenue")} value={money(fin.revenue)} />
        <Stat label={t("dashboard.expenses")} value={money(fin.expensesTotal)} />
        <Stat label={t("dashboard.profit")} value={money(fin.profit)} hint={fin.margin === null ? undefined : `${t("finance.margin")}: ${fin.margin}%`} />
        <Stat label={t("dashboard.avgCheck")} value={money(fin.avgCheck)} />
        <Stat label={t("dashboard.clients")} value={clientIds.length} />
        <Stat label={t("dashboard.newClients")} value={newClients} />
        <Stat label={t("dashboard.appointments")} value={active.length} />
        {isPro ? <Stat label={t("dashboard.repeat")} value={`${repeat}%`} /> : <Stat label={t("dashboard.repeat")} value="PRO" />}
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <section className="card">
          <h2 className="mb-2 text-sm font-semibold text-brand">{t("dashboard.revenueChart")}</h2>
          <Bars data={revenueSeries} />
        </section>
        <section className="card">
          <h2 className="mb-2 text-sm font-semibold text-brand">{t("dashboard.expensesChart")}</h2>
          <Bars data={expenseSeries} color="bg-brand" />
        </section>
        {isPro ? (
          <>
            <section className="card">
              <h2 className="mb-3 text-sm font-semibold text-brand">{t("dashboard.popularity")}</h2>
              {popularityData.length ? <HBars data={popularityData} /> : <p className="text-sm text-slate-500">{t("common.noData")}</p>}
            </section>
            <section className="card">
              <h2 className="mb-3 text-sm font-semibold text-brand">{t("dashboard.load")}</h2>
              <div className="text-3xl font-bold text-brand">{load}%</div>
              <div className="mt-2 h-2 rounded-full bg-slate-100">
                <div className="h-2 rounded-full bg-accent" style={{ width: `${Math.min(100, load)}%` }} />
              </div>
              <p className="mt-2 text-xs text-slate-500">{t("dashboard.loadHint", { booked: Math.round(bookedMinutes / 60), work: Math.round(workMinutes / 60) })}</p>
            </section>
          </>
        ) : (
          <>
            {lock}
            {lock}
          </>
        )}
      </div>
      <p className="mt-4 text-xs text-slate-400">{t("dashboard.note", { today: ymdInTz(new Date(), tz) })}</p>
    </>
  );
}
