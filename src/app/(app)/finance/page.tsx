import Link from "next/link";
import { formatMoney } from "@/lib/money";
import { formatYmd, periodRange, ymdInTz } from "@/lib/tz";
import { EXPENSE_CATEGORIES } from "@/lib/validation";
import { Banner, Field, HBars, PageTitle, Stat } from "@/components/ui";
import { ConfirmButton } from "@/components/confirm-button";
import { PeriodPicker } from "@/components/period-picker";
import { requireContext } from "@/server/session";
import { financeSummary } from "@/server/stats";
import { addExpense, addIncome, deleteExpense, deleteIncome, updateExpense, updateIncome } from "@/server/finance-actions";

export default async function FinancePage({ searchParams }: { searchParams: Promise<{ period?: string; from?: string; to?: string; error?: string; ok?: string }> }) {
  const sp = await searchParams;
  const { t, tz, businessId, currency, locale, plan } = await requireContext();
  const range = periodRange(sp.period, tz, { from: sp.from, to: sp.to });
  const fin = await financeSummary({ businessId }, range);
  const money = (n: number) => formatMoney(n, currency, locale);
  const today = ymdInTz(new Date(), tz);

  return (
    <>
      <PageTitle>{t("nav.finance")}</PageTitle>
      <Banner error={sp.error} ok={sp.ok} t={t} />
      <PeriodPicker basePath="/finance" range={range} t={t} />

      <div className="mb-4 grid grid-cols-2 gap-3 md:grid-cols-5">
        <Stat label={t("finance.turnover")} value={money(fin.revenue)} />
        <Stat label={t("dashboard.expenses")} value={money(fin.expensesTotal)} />
        <Stat label={t("dashboard.profit")} value={money(fin.profit)} />
        <Stat label={t("finance.margin")} value={fin.margin === null ? "—" : `${fin.margin}%`} />
        <Stat label={t("dashboard.avgCheck")} value={money(fin.avgCheck)} />
      </div>

      <section className="mb-6">
        <h2 className="mb-2 text-lg font-semibold text-brand">{t("finance.byService")}</h2>
        {plan === "PRO" ? (
          <div className="card">{fin.byService.length ? <HBars data={fin.byService} format={money} /> : <p className="text-sm text-slate-500">{t("common.noData")}</p>}</div>
        ) : (
          <div className="card text-center text-sm text-slate-500">
            {t("plan.proOnly")} <Link href="/settings#subscription" className="text-accent">{t("plan.details")}</Link>
          </div>
        )}
      </section>

      <section className="mb-8">
        <div className="mb-2 flex items-center justify-between">
          <h2 className="text-lg font-semibold text-brand">{t("finance.income")}</h2>
        </div>
        <details className="card mb-3">
          <summary className="cursor-pointer text-sm font-semibold text-accent">{t("finance.addIncome")}</summary>
          <form action={addIncome} className="mt-3 space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <Field label={t("finance.type")}>
                <select name="paymentType" className="input">
                  <option value="ADDITIONAL_SALE">{t("payType.ADDITIONAL_SALE")}</option>
                  <option value="OTHER_INCOME">{t("payType.OTHER_INCOME")}</option>
                </select>
              </Field>
              <Field label={t("finance.amount")}><input name="amount" type="number" min={1} className="input" required /></Field>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Field label={t("appointment.date")}><input name="date" type="date" className="input" defaultValue={today} required /></Field>
              <Field label={t("finance.note")}><input name="note" className="input" maxLength={300} /></Field>
            </div>
            <button className="btn">{t("common.add")}</button>
          </form>
        </details>

        {fin.payments.length === 0 ? (
          <div className="card text-sm text-slate-500">{t("common.noData")}</div>
        ) : (
          <ul className="space-y-2">
            {fin.payments.map((p) => (
              <li key={p.id} className="card">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-sm font-medium">{t(`payType.${p.paymentType}`)}</div>
                    <div className="truncate text-xs text-slate-500">
                      {formatYmd(ymdInTz(p.paymentDate, tz))}
                      {p.appointment ? ` · ${p.appointment.client.name} · ${p.appointment.service.name}` : ""}
                      {p.note ? ` · ${p.note}` : ""}
                    </div>
                  </div>
                  <div className={`font-semibold ${p.amount < 0 ? "text-red-600" : ""}`}>{money(p.amount)}</div>
                </div>
                {p.appointment ? (
                  <Link href={`/appointments/${p.appointment.id}`} className="mt-1 inline-block text-xs text-accent">{t("finance.openAppointment")}</Link>
                ) : (
                  <details className="mt-2">
                    <summary className="cursor-pointer text-xs text-accent">{t("common.edit")}</summary>
                    <form action={updateIncome} className="mt-2 space-y-2">
                      <input type="hidden" name="id" value={p.id} />
                      <div className="grid grid-cols-2 gap-2">
                        <select name="paymentType" className="input" defaultValue={p.paymentType}>
                          <option value="ADDITIONAL_SALE">{t("payType.ADDITIONAL_SALE")}</option>
                          <option value="OTHER_INCOME">{t("payType.OTHER_INCOME")}</option>
                        </select>
                        <input name="amount" type="number" min={1} className="input" defaultValue={p.amount} required />
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <input name="date" type="date" className="input" defaultValue={ymdInTz(p.paymentDate, tz)} required />
                        <input name="note" className="input" defaultValue={p.note ?? ""} maxLength={300} />
                      </div>
                      <button className="btn">{t("common.save")}</button>
                    </form>
                    <form action={deleteIncome} className="mt-2">
                      <input type="hidden" name="id" value={p.id} />
                      <ConfirmButton message={t("common.confirmDelete")} className="text-sm text-red-600">{t("common.delete")}</ConfirmButton>
                    </form>
                  </details>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>

      <section>
        <h2 className="mb-2 text-lg font-semibold text-brand">{t("finance.expensesTitle")}</h2>
        <details className="card mb-3">
          <summary className="cursor-pointer text-sm font-semibold text-accent">{t("finance.addExpense")}</summary>
          <form action={addExpense} className="mt-3 space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <Field label={t("finance.category")}>
                <select name="category" className="input">
                  {EXPENSE_CATEGORIES.map((c) => <option key={c} value={c}>{t(`expCat.${c}`)}</option>)}
                </select>
              </Field>
              <Field label={t("finance.amount")}><input name="amount" type="number" min={1} className="input" required /></Field>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Field label={t("appointment.date")}><input name="date" type="date" className="input" defaultValue={today} required /></Field>
              <Field label={t("finance.note")}><input name="description" className="input" maxLength={300} /></Field>
            </div>
            <button className="btn">{t("common.add")}</button>
          </form>
        </details>

        {fin.expenses.length === 0 ? (
          <div className="card text-sm text-slate-500">{t("common.noData")}</div>
        ) : (
          <ul className="space-y-2">
            {fin.expenses.map((e) => (
              <li key={e.id} className="card">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-sm font-medium">{t(`expCat.${e.category}`)}</div>
                    <div className="truncate text-xs text-slate-500">{formatYmd(e.date.toISOString().slice(0, 10))}{e.description ? ` · ${e.description}` : ""}</div>
                  </div>
                  <div className="font-semibold">{money(e.amount)}</div>
                </div>
                <details className="mt-2">
                  <summary className="cursor-pointer text-xs text-accent">{t("common.edit")}</summary>
                  <form action={updateExpense} className="mt-2 space-y-2">
                    <input type="hidden" name="id" value={e.id} />
                    <div className="grid grid-cols-2 gap-2">
                      <select name="category" className="input" defaultValue={e.category}>
                        {EXPENSE_CATEGORIES.map((c) => <option key={c} value={c}>{t(`expCat.${c}`)}</option>)}
                      </select>
                      <input name="amount" type="number" min={1} className="input" defaultValue={e.amount} required />
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <input name="date" type="date" className="input" defaultValue={e.date.toISOString().slice(0, 10)} required />
                      <input name="description" className="input" defaultValue={e.description ?? ""} maxLength={300} />
                    </div>
                    <button className="btn">{t("common.save")}</button>
                  </form>
                  <form action={deleteExpense} className="mt-2">
                    <input type="hidden" name="id" value={e.id} />
                    <ConfirmButton message={t("common.confirmDelete")} className="text-sm text-red-600">{t("common.delete")}</ConfirmButton>
                  </form>
                </details>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
