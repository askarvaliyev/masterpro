import Link from "next/link";
import type { TFn } from "@/i18n";
import type { PeriodRange } from "@/lib/tz";

/** Выбор периода: сегодня / неделя / месяц / произвольный (GET-форма, без JS) */
export function PeriodPicker({ basePath, range, t }: { basePath: string; range: PeriodRange; t: TFn }) {
  const keys = ["today", "week", "month"] as const;
  return (
    <div className="mb-4 space-y-2">
      <div className="flex gap-2 overflow-x-auto">
        {keys.map((k) => (
          <Link
            key={k}
            href={`${basePath}?period=${k}`}
            className={`whitespace-nowrap rounded-full px-4 py-1.5 text-sm ${range.period === k ? "bg-brand text-white" : "bg-white text-slate-600"}`}
          >
            {t(`period.${k}`)}
          </Link>
        ))}
      </div>
      <form className="flex flex-wrap items-end gap-2">
        <input type="hidden" name="period" value="custom" />
        <label className="text-xs text-slate-500">
          {t("period.from")}
          <input type="date" name="from" className="input mt-0.5" defaultValue={range.startYmd} required />
        </label>
        <label className="text-xs text-slate-500">
          {t("period.to")}
          <input type="date" name="to" className="input mt-0.5" defaultValue={range.period === "custom" ? new Date(new Date(`${range.endYmd}T00:00:00Z`).getTime() - 86400000).toISOString().slice(0, 10) : undefined} required />
        </label>
        <button className={`btn ${range.period === "custom" ? "" : "opacity-80"}`}>{t("period.custom")}</button>
      </form>
    </div>
  );
}
