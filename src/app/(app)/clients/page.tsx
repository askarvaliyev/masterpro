import Link from "next/link";
import { Plus } from "lucide-react";
import { Banner, PageTitle } from "@/components/ui";
import { formatYmd, ymdInTz } from "@/lib/tz";
import { requireContext } from "@/server/session";
import { loadClientsWithFlags } from "@/server/segments";
import { START_CLIENT_LIMIT } from "@/lib/plans";

const FILTERS = ["all", "new", "regular", "inactive", "birthday"] as const;

export default async function ClientsPage({ searchParams }: { searchParams: Promise<{ q?: string; f?: string; error?: string }> }) {
  const sp = await searchParams;
  const ctx = await requireContext();
  const { t, tz, plan } = ctx;
  const f = (FILTERS as readonly string[]).includes(sp.f ?? "") ? (sp.f as (typeof FILTERS)[number]) : "all";
  const q = (sp.q ?? "").trim().toLowerCase();
  const qDigits = q.replace(/\D/g, "");

  const all = await loadClientsWithFlags(ctx);
  const list = all
    .filter((c) => {
      if (q && !(c.name.toLowerCase().includes(q) || (qDigits && c.phone.replace(/\D/g, "").includes(qDigits)))) return false;
      if (f === "new") return c.flags.isNew;
      if (f === "regular") return c.flags.isRegular;
      if (f === "inactive") return c.flags.isInactive;
      if (f === "birthday") return c.flags.birthdaySoon;
      return true;
    })
    .slice(0, 200);

  return (
    <>
      <PageTitle action={<Link href="/clients/new" className="btn"><Plus size={16} /> {t("common.add")}</Link>}>{t("nav.clients")}</PageTitle>
      <Banner error={sp.error} t={t} />
      {plan === "START" ? (
        <p className="mb-3 text-xs text-slate-500">{t("clients.limitInfo", { n: all.length, max: START_CLIENT_LIMIT })}</p>
      ) : null}
      <form className="mb-3 flex gap-2">
        <input name="q" defaultValue={sp.q ?? ""} placeholder={t("clients.searchPlaceholder")} className="input" />
        {f !== "all" ? <input type="hidden" name="f" value={f} /> : null}
        <button className="btn">{t("common.search")}</button>
      </form>
      <div className="mb-4 flex gap-2 overflow-x-auto pb-1">
        {FILTERS.map((x) => (
          <Link
            key={x}
            href={`/clients?f=${x}${sp.q ? `&q=${encodeURIComponent(sp.q)}` : ""}`}
            className={`whitespace-nowrap rounded-full px-3 py-1.5 text-sm ${f === x ? "bg-brand text-white" : "bg-white text-slate-600"}`}
          >
            {t(`clients.filter.${x}`)}
          </Link>
        ))}
      </div>
      {list.length === 0 ? (
        <div className="card text-center text-slate-500">{all.length === 0 ? t("clients.empty") : t("common.nothingFound")}</div>
      ) : (
        <ul className="space-y-2">
          {list.map((c) => (
            <li key={c.id}>
              <Link href={`/clients/${c.id}`} className="card flex items-center justify-between gap-3 hover:border-accent">
                <div className="min-w-0">
                  <div className="truncate font-semibold text-brand">{c.name}</div>
                  <div className="text-xs text-slate-500">{c.phone || "—"}</div>
                </div>
                <div className="text-right text-xs text-slate-500">
                  <div>{t("clients.visits")}: {c.completedVisits}</div>
                  {c.lastVisitAt ? <div>{formatYmd(ymdInTz(c.lastVisitAt, tz))}</div> : null}
                  {c.flags.isInactive ? <span className="badge bg-amber-100 text-amber-800">{t("clients.inactive")}</span> : null}
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
