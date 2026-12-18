import Link from "next/link";
import { Plus } from "lucide-react";
import { db } from "@/lib/db";
import { formatMoney, grossProfit } from "@/lib/money";
import { Banner, PageTitle } from "@/components/ui";
import { requireContext } from "@/server/session";

export default async function ServicesPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const sp = await searchParams;
  const { t, businessId, currency, locale } = await requireContext();
  const services = await db.service.findMany({ where: { businessId }, orderBy: [{ isActive: "desc" }, { name: "asc" }] });
  const money = (n: number) => formatMoney(n, currency, locale);

  return (
    <>
      <PageTitle action={<Link href="/services/new" className="btn"><Plus size={16} /> {t("common.add")}</Link>}>{t("nav.services")}</PageTitle>
      <Banner error={sp.error} t={t} />
      {services.length === 0 ? (
        <div className="card text-center text-slate-500">
          <p>{t("services.empty")}</p>
          <Link href="/services/new" className="btn mt-3">{t("services.addFirst")}</Link>
        </div>
      ) : (
        <ul className="space-y-2">
          {services.map((s) => (
            <li key={s.id}>
              <Link href={`/services/${s.id}`} className={`card block hover:border-accent ${s.isActive ? "" : "opacity-60"}`}>
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="truncate font-semibold text-brand">{s.name}</div>
                    <div className="text-xs text-slate-500">
                      {[s.category, t("common.minutes", { n: s.duration })].filter(Boolean).join(" · ")}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="font-semibold">{money(s.price)}</div>
                    <div className="text-xs text-emerald-600">{t("services.gross")}: {money(grossProfit(s.price, s.materialCost))}</div>
                  </div>
                </div>
                {!s.isActive ? <span className="badge mt-2 bg-slate-200 text-slate-600">{t("services.inactive")}</span> : null}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
