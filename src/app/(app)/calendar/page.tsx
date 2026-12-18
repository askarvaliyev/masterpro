import Link from "next/link";
import { ChevronLeft, ChevronRight, Plus } from "lucide-react";
import { db } from "@/lib/db";
import { formatMoney, netPrice } from "@/lib/money";
import {
  addDaysYmd, addMonthsYmd, daysBetween, formatYmd, hmInTz, startOfMonthYmd, startOfWeekYmd, weekdayIso, ymdInTz, zonedToUtc,
} from "@/lib/tz";
import { Banner, PageTitle, StatusBadge } from "@/components/ui";
import { requireContext } from "@/server/session";

const VIEWS = ["day", "week", "month"] as const;
type View = (typeof VIEWS)[number];

export default async function CalendarPage({ searchParams }: { searchParams: Promise<{ view?: string; date?: string; error?: string }> }) {
  const sp = await searchParams;
  const { t, businessId, tz, currency, locale } = await requireContext();
  const today = ymdInTz(new Date(), tz);
  const view: View = (VIEWS as readonly string[]).includes(sp.view ?? "") ? (sp.view as View) : "day";
  const date = /^\d{4}-\d{2}-\d{2}$/.test(sp.date ?? "") ? sp.date! : today;

  let startYmd: string, endYmd: string, prev: string, next: string;
  if (view === "day") {
    startYmd = date; endYmd = addDaysYmd(date, 1); prev = addDaysYmd(date, -1); next = addDaysYmd(date, 1);
  } else if (view === "week") {
    startYmd = startOfWeekYmd(date); endYmd = addDaysYmd(startYmd, 7); prev = addDaysYmd(date, -7); next = addDaysYmd(date, 7);
  } else {
    const first = startOfMonthYmd(date);
    startYmd = startOfWeekYmd(first);
    const lastDay = addDaysYmd(addMonthsYmd(first, 1), -1);
    endYmd = addDaysYmd(startOfWeekYmd(lastDay), 7);
    prev = addMonthsYmd(first, -1); next = addMonthsYmd(first, 1);
  }

  const appts = await db.appointment.findMany({
    where: { businessId, startAt: { gte: zonedToUtc(startYmd, "00:00", tz), lt: zonedToUtc(endYmd, "00:00", tz) } },
    orderBy: { startAt: "asc" },
    include: { client: { select: { name: true } }, service: { select: { name: true } } },
  });
  const byDay = new Map<string, typeof appts>();
  for (const a of appts) {
    const k = ymdInTz(a.startAt, tz);
    byDay.set(k, [...(byDay.get(k) ?? []), a]);
  }

  const money = (n: number) => formatMoney(n, currency, locale);
  const link = (v: View, d: string) => `/calendar?view=${v}&date=${d}`;
  const title = view === "month" ? `${t(`months.${Number(date.slice(5, 7))}`)} ${date.slice(0, 4)}` : view === "week" ? `${formatYmd(startYmd)} – ${formatYmd(addDaysYmd(endYmd, -1))}` : formatYmd(date);

  const Card = ({ a }: { a: (typeof appts)[number] }) => (
    <Link href={`/appointments/${a.id}`} className={`card block hover:border-accent ${a.status === "CANCELLED" || a.status === "NO_SHOW" ? "opacity-60" : ""}`}>
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="text-sm font-semibold text-brand">{hmInTz(a.startAt, tz)}–{hmInTz(a.endAt, tz)} · {a.client.name}</div>
          <div className="truncate text-xs text-slate-500">{a.service.name}</div>
        </div>
        <div className="text-right">
          <div className="text-sm font-medium">{money(netPrice(a.price, a.discount))}</div>
          <StatusBadge status={a.status} t={t} />
        </div>
      </div>
    </Link>
  );

  return (
    <>
      <PageTitle action={<Link href={`/appointments/new?date=${view === "day" ? date : today}`} className="btn"><Plus size={16} /> {t("calendar.newAppointment")}</Link>}>
        {t("nav.calendar")}
      </PageTitle>
      <Banner error={sp.error} t={t} />

      <div className="mb-3 flex gap-2">
        {VIEWS.map((v) => (
          <Link key={v} href={link(v, date)} className={`rounded-full px-4 py-1.5 text-sm ${view === v ? "bg-brand text-white" : "bg-white text-slate-600"}`}>
            {t(`calendar.${v}`)}
          </Link>
        ))}
        <Link href={link(view, today)} className="ml-auto rounded-full bg-white px-4 py-1.5 text-sm text-slate-600">{t("calendar.today")}</Link>
      </div>
      <div className="mb-4 flex items-center justify-between">
        <Link href={link(view, prev)} aria-label="prev" className="rounded-xl bg-white p-2"><ChevronLeft size={18} /></Link>
        <div className="font-semibold text-brand">{title}</div>
        <Link href={link(view, next)} aria-label="next" className="rounded-xl bg-white p-2"><ChevronRight size={18} /></Link>
      </div>

      {view === "day" ? (
        (byDay.get(date) ?? []).length === 0 ? (
          <div className="card text-center text-slate-500">{t("calendar.emptyDay")}</div>
        ) : (
          <ul className="space-y-2">{(byDay.get(date) ?? []).map((a) => <li key={a.id}><Card a={a} /></li>)}</ul>
        )
      ) : null}

      {view === "week" ? (
        <div className="space-y-4">
          {daysBetween(startYmd, endYmd).map((d) => (
            <section key={d}>
              <Link href={link("day", d)} className={`mb-1 block text-sm font-semibold ${d === today ? "text-accent" : "text-slate-500"}`}>
                {t(`weekdays.${weekdayIso(d)}`)}, {formatYmd(d).slice(0, 5)}
              </Link>
              {(byDay.get(d) ?? []).length === 0 ? (
                <div className="text-xs text-slate-400">—</div>
              ) : (
                <ul className="space-y-2">{(byDay.get(d) ?? []).map((a) => <li key={a.id}><Card a={a} /></li>)}</ul>
              )}
            </section>
          ))}
        </div>
      ) : null}

      {view === "month" ? (
        <div className="card p-2">
          <div className="grid grid-cols-7 text-center text-xs text-slate-400">
            {[1, 2, 3, 4, 5, 6, 7].map((n) => <div key={n} className="py-1">{t(`weekdays.${n}`)}</div>)}
          </div>
          <div className="grid grid-cols-7 gap-1">
            {daysBetween(startYmd, endYmd).map((d) => {
              const n = (byDay.get(d) ?? []).filter((a) => a.status !== "CANCELLED").length;
              const inMonth = d.slice(0, 7) === date.slice(0, 7);
              return (
                <Link
                  key={d}
                  href={link("day", d)}
                  className={`flex h-14 flex-col items-center justify-center rounded-lg text-sm ${inMonth ? "bg-slate-50" : "opacity-40"} ${d === today ? "ring-2 ring-accent" : ""}`}
                >
                  <span>{Number(d.slice(8))}</span>
                  {n > 0 ? <span className="mt-0.5 rounded-full bg-accent px-1.5 text-[10px] font-bold text-white">{n}</span> : null}
                </Link>
              );
            })}
          </div>
        </div>
      ) : null}
    </>
  );
}
