import Link from "next/link";
import { makeT } from "@/i18n";
import { whatsappLink } from "@/lib/phone";
import { Banner, PageTitle } from "@/components/ui";
import { CopyButton } from "@/components/copy-button";
import { requireContext } from "@/server/session";
import { hasActiveConsent, loadClientsWithFlags } from "@/server/segments";

const SEGMENTS = ["new", "regular", "inactive", "birthday"] as const;
const TEMPLATES = ["rebook", "thanks", "birthday", "winback"] as const;
const DEFAULT_TPL: Record<(typeof SEGMENTS)[number], (typeof TEMPLATES)[number]> = {
  new: "thanks", regular: "rebook", inactive: "winback", birthday: "birthday",
};

export default async function MarketingPage({ searchParams }: { searchParams: Promise<{ seg?: string; tpl?: string; lang?: string; error?: string }> }) {
  const sp = await searchParams;
  const ctx = await requireContext();
  const { t, plan, user, business, locale } = ctx;

  if (plan !== "PRO") {
    return (
      <>
        <PageTitle>{t("nav.marketing")}</PageTitle>
        <div className="card text-center text-sm text-slate-600">
          <p>{t("plan.proOnly")}</p>
          <Link href="/settings#subscription" className="btn mt-3">{t("plan.details")}</Link>
        </div>
      </>
    );
  }

  const seg = (SEGMENTS as readonly string[]).includes(sp.seg ?? "") ? (sp.seg as (typeof SEGMENTS)[number]) : "inactive";
  const tpl = (TEMPLATES as readonly string[]).includes(sp.tpl ?? "") ? (sp.tpl as (typeof TEMPLATES)[number]) : DEFAULT_TPL[seg];
  const lang = sp.lang === "kk" ? "kk" : sp.lang === "ru" ? "ru" : locale;
  const tm = makeT(lang);

  const all = await loadClientsWithFlags(ctx);
  const inSeg = all.filter((c) => {
    if (seg === "new") return c.flags.isNew;
    if (seg === "regular") return c.flags.isRegular;
    if (seg === "inactive") return c.flags.isInactive;
    return c.flags.birthdaySoon;
  });
  // Сообщения готовятся только тем, кто дал согласие и не отозвал его
  const list = inSeg.filter((c) => hasActiveConsent(c) && c.phone);
  const excluded = inSeg.length - list.length;

  const url = (o: Partial<{ seg: string; tpl: string; lang: string }>) =>
    `/marketing?seg=${o.seg ?? seg}&tpl=${o.tpl ?? tpl}&lang=${o.lang ?? lang}`;

  return (
    <>
      <PageTitle>{t("nav.marketing")}</PageTitle>
      <Banner error={sp.error} t={t} />
      <p className="mb-3 text-sm text-slate-500">{t("marketing.hint")}</p>

      <div className="mb-3 flex gap-2 overflow-x-auto pb-1">
        {SEGMENTS.map((s) => (
          <Link key={s} href={url({ seg: s, tpl: DEFAULT_TPL[s] })} className={`whitespace-nowrap rounded-full px-3 py-1.5 text-sm ${seg === s ? "bg-brand text-white" : "bg-white text-slate-600"}`}>
            {t(`marketing.seg.${s}`)}
          </Link>
        ))}
      </div>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        {TEMPLATES.map((k) => (
          <Link key={k} href={url({ tpl: k })} className={`rounded-full px-3 py-1 text-xs ${tpl === k ? "bg-accent text-white" : "bg-white text-slate-600"}`}>
            {t(`tplName.${k}`)}
          </Link>
        ))}
        <span className="ml-auto flex gap-2 text-sm">
          <Link href={url({ lang: "ru" })} className={lang === "ru" ? "font-bold text-brand" : "text-slate-500"}>RU</Link>
          <Link href={url({ lang: "kk" })} className={lang === "kk" ? "font-bold text-brand" : "text-slate-500"}>ҚАЗ</Link>
        </span>
      </div>

      {excluded > 0 ? <p className="mb-2 text-xs text-amber-700">{t("marketing.excluded", { n: excluded })}</p> : null}

      {list.length === 0 ? (
        <div className="card text-center text-sm text-slate-500">{t("marketing.empty")}</div>
      ) : (
        <ul className="space-y-2">
          {list.slice(0, 100).map((c) => {
            const text = tm(`tpl.${tpl}`, { name: c.name, studio: business.name, master: user.name });
            return (
              <li key={c.id} className="card space-y-2">
                <Link href={`/clients/${c.id}`} className="font-semibold text-brand">{c.name}</Link>
                <p className="whitespace-pre-wrap text-sm text-slate-700">{text}</p>
                <div className="flex gap-2">
                  <CopyButton text={text} label={t("common.copy")} doneLabel={t("common.copied")} />
                  <a href={whatsappLink(c.phone, text)} target="_blank" rel="noopener noreferrer" className="btn-accent">WhatsApp</a>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
