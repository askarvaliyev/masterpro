import type { ReactNode } from "react";
import type { TFn } from "@/i18n";

export function Banner({ error, ok, t }: { error?: string; ok?: string; t: TFn }) {
  if (error) {
    return <div className="mb-4 rounded-xl bg-red-50 p-3 text-sm text-red-700">{t(`errors.${error}`)}</div>;
  }
  if (ok) {
    return <div className="mb-4 rounded-xl bg-emerald-50 p-3 text-sm text-emerald-700">{t("common.saved")}</div>;
  }
  return null;
}

export function PageTitle({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className="mb-4 flex items-center justify-between gap-3">
      <h1 className="text-xl font-bold text-brand md:text-2xl">{children}</h1>
      {action}
    </div>
  );
}

export function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="label">{label}</span>
      {children}
    </label>
  );
}

export function Stat({ label, value, hint }: { label: string; value: ReactNode; hint?: string }) {
  return (
    <div className="card">
      <div className="text-xs text-slate-500">{label}</div>
      <div className="mt-1 text-xl font-bold text-brand">{value}</div>
      {hint ? <div className="mt-0.5 text-xs text-slate-400">{hint}</div> : null}
    </div>
  );
}

const STATUS_STYLE: Record<string, string> = {
  PENDING: "bg-amber-100 text-amber-800",
  CONFIRMED: "bg-sky-100 text-sky-800",
  COMPLETED: "bg-emerald-100 text-emerald-800",
  CANCELLED: "bg-slate-200 text-slate-600",
  NO_SHOW: "bg-red-100 text-red-700",
};

export function StatusBadge({ status, t }: { status: string; t: TFn }) {
  return <span className={`badge ${STATUS_STYLE[status] ?? ""}`}>{t(`status.${status}`)}</span>;
}

export function Bars({ data, color = "bg-accent" }: { data: { label: string; value: number }[]; color?: string }) {
  const max = Math.max(1, ...data.map((d) => d.value));
  return (
    <div className="flex h-28 items-end gap-px">
      {data.map((d) => (
        <div
          key={d.label}
          title={`${d.label}: ${d.value}`}
          className={`flex-1 rounded-t ${color}`}
          style={{ height: `${Math.max(2, (Math.max(0, d.value) / max) * 100)}%` }}
        />
      ))}
    </div>
  );
}

export function HBars({ data, format }: { data: { label: string; value: number }[]; format?: (n: number) => string }) {
  const max = Math.max(1, ...data.map((d) => d.value));
  return (
    <ul className="space-y-2">
      {data.map((d) => (
        <li key={d.label}>
          <div className="flex justify-between text-sm">
            <span className="truncate pr-2">{d.label}</span>
            <span className="text-slate-500">{format ? format(d.value) : d.value}</span>
          </div>
          <div className="mt-1 h-2 rounded-full bg-slate-100">
            <div className="h-2 rounded-full bg-accent" style={{ width: `${(d.value / max) * 100}%` }} />
          </div>
        </li>
      ))}
    </ul>
  );
}
