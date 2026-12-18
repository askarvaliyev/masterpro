import { db } from "@/lib/db";
import { CURRENCIES, TIMEZONES } from "@/lib/validation";
import { PLAN_PRICE_MONTHLY, YEARLY_MONTHS_CHARGED } from "@/lib/plans";
import { formatMoney } from "@/lib/money";
import { formatYmd, ymdInTz } from "@/lib/tz";
import { Banner, Field, PageTitle } from "@/components/ui";
import { ConfirmButton } from "@/components/confirm-button";
import { requireContext } from "@/server/session";
import { logout } from "@/server/auth-actions";
import { addDayOff, changePassword, deleteAccount, deleteDayOff, updateProfile, updateSchedule } from "@/server/settings-actions";

export default async function SettingsPage({ searchParams }: { searchParams: Promise<{ error?: string; ok?: string }> }) {
  const sp = await searchParams;
  const { t, user, business, businessId, tz, plan, inactiveDays, locale } = await requireContext();

  const [workDays, breaks, daysOff] = await Promise.all([
    db.workDay.findMany({ where: { businessId } }),
    db.workBreak.findMany({ where: { businessId } }),
    db.dayOff.findMany({ where: { businessId, date: { gte: new Date(`${ymdInTz(new Date(), tz)}T00:00:00Z`) } }, orderBy: { date: "asc" } }),
  ]);
  const sub = business.subscription;

  return (
    <>
      <PageTitle>{t("nav.settings")}</PageTitle>
      <Banner error={sp.error} ok={sp.ok} t={t} />

      <section className="mb-8">
        <h2 className="mb-2 text-lg font-semibold text-brand">{t("settings.profile")}</h2>
        <form action={updateProfile} className="card space-y-4">
          <Field label={t("settings.masterName")}><input name="name" className="input" defaultValue={user.name} required minLength={2} /></Field>
          <Field label={t("settings.studio")}><input name="studio" className="input" defaultValue={business.name} required minLength={2} /></Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label={t("settings.phone")}><input name="phone" type="tel" className="input" defaultValue={user.phone ?? ""} /></Field>
            <Field label={t("settings.city")}><input name="city" className="input" defaultValue={business.city ?? ""} /></Field>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Field label={t("settings.currency")}>
              <select name="currency" className="input" defaultValue={business.currency}>{CURRENCIES.map((c) => <option key={c}>{c}</option>)}</select>
            </Field>
            <Field label={t("settings.timezone")}>
              <select name="timezone" className="input" defaultValue={user.timezone}>{TIMEZONES.map((z) => <option key={z}>{z}</option>)}</select>
            </Field>
          </div>
          <Field label={t("settings.language")}>
            <select name="language" className="input" defaultValue={user.language}>
              <option value="RU">Русский</option>
              <option value="KK">Қазақша</option>
            </select>
          </Field>
          <Field label={t("settings.inactiveDays")}>
            <input name="inactiveDays" type="number" min={14} max={365} className="input" defaultValue={inactiveDays} required />
          </Field>
          <p className="text-xs text-slate-500">{t("settings.inactiveHint")}</p>
          <button className="btn">{t("common.save")}</button>
        </form>
      </section>

      <section id="schedule" className="mb-8">
        <h2 className="mb-2 text-lg font-semibold text-brand">{t("settings.schedule")}</h2>
        <form action={updateSchedule} className="card space-y-3">
          {[1, 2, 3, 4, 5, 6, 7].map((n) => {
            const d = workDays.find((w) => w.weekday === n);
            const b = breaks.find((x) => x.weekday === n);
            return (
              <div key={n} className="rounded-xl border border-slate-100 p-3">
                <label className="flex items-center gap-2 font-medium">
                  <input type="checkbox" name={`wd${n}_work`} defaultChecked={d?.isWorking ?? n <= 6} className="h-4 w-4" />
                  {t(`weekdaysLong.${n}`)}
                </label>
                <div className="mt-2 grid grid-cols-2 gap-2">
                  <input type="time" name={`wd${n}_start`} defaultValue={d?.startTime ?? "10:00"} className="input" required />
                  <input type="time" name={`wd${n}_end`} defaultValue={d?.endTime ?? "19:00"} className="input" required />
                </div>
                <div className="mt-2 grid grid-cols-2 gap-2">
                  <input type="time" name={`wd${n}_bstart`} defaultValue={b?.startTime ?? ""} className="input" aria-label={t("settings.breakFrom")} />
                  <input type="time" name={`wd${n}_bend`} defaultValue={b?.endTime ?? ""} className="input" aria-label={t("settings.breakTo")} />
                </div>
                <div className="mt-1 text-xs text-slate-400">{t("settings.breakHint")}</div>
              </div>
            );
          })}
          <button className="btn">{t("common.save")}</button>
          <p className="text-xs text-slate-500">{t("settings.scheduleNote")}</p>
        </form>

        <h3 className="mb-2 mt-4 font-semibold text-brand">{t("settings.daysOff")}</h3>
        <form action={addDayOff} className="card mb-2 grid grid-cols-[1fr_1fr_auto] items-end gap-2">
          <Field label={t("appointment.date")}><input type="date" name="date" className="input" required /></Field>
          <Field label={t("settings.reason")}><input name="reason" className="input" maxLength={100} /></Field>
          <button className="btn">{t("common.add")}</button>
        </form>
        <ul className="space-y-2">
          {daysOff.map((d) => (
            <li key={d.id} className="card flex items-center justify-between">
              <span className="text-sm">{formatYmd(d.date.toISOString().slice(0, 10))}{d.reason ? ` · ${d.reason}` : ""}</span>
              <form action={deleteDayOff}>
                <input type="hidden" name="id" value={d.id} />
                <button className="text-sm text-red-600">{t("common.delete")}</button>
              </form>
            </li>
          ))}
        </ul>
      </section>

      <section id="subscription" className="mb-8">
        <h2 className="mb-2 text-lg font-semibold text-brand">{t("settings.subscription")}</h2>
        <div className="card space-y-1 text-sm">
          <div>{t("sub.currentPlan")}: <b>{plan}</b></div>
          <div>{t("sub.status")}: <b>{sub ? t(`sub.st.${sub.status}`) : "—"}</b></div>
          {sub ? <div>{t("sub.period")}: {formatYmd(ymdInTz(sub.startDate, tz))} – {formatYmd(ymdInTz(sub.endDate, tz))}</div> : null}
          <hr className="my-2" />
          <div>START — {formatMoney(PLAN_PRICE_MONTHLY.START, "KZT", locale)} / {t("sub.month")}</div>
          <div>PRO — {formatMoney(PLAN_PRICE_MONTHLY.PRO, "KZT", locale)} / {t("sub.month")}</div>
          <div className="text-xs text-slate-500">{t("sub.yearly", { months: YEARLY_MONTHS_CHARGED })}</div>
          <p className="pt-2 text-xs text-slate-500">{t("sub.paymentNote")}</p>
        </div>
      </section>

      <section className="mb-8">
        <h2 className="mb-2 text-lg font-semibold text-brand">{t("settings.security")}</h2>
        <form action={changePassword} className="card mb-3 space-y-3">
          <Field label={t("settings.currentPassword")}><input name="current" type="password" className="input" autoComplete="current-password" required /></Field>
          <Field label={t("auth.passwordNew")}><input name="password" type="password" className="input" autoComplete="new-password" required minLength={8} /></Field>
          <button className="btn">{t("settings.changePassword")}</button>
        </form>
        <div className="card mb-3 flex flex-wrap items-center gap-3">
          <a href="/api/export" className="btn-ghost">{t("settings.export")}</a>
          <form action={logout}><button className="btn-ghost">{t("nav.logout")}</button></form>
        </div>
        <form action={deleteAccount} className="card space-y-3 border-red-200">
          <h3 className="font-semibold text-red-700">{t("settings.deleteAccount")}</h3>
          <p className="text-sm text-slate-600">{t("settings.deleteWarn")}</p>
          <Field label={t("auth.password")}><input name="password" type="password" className="input" required /></Field>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="confirm" className="h-4 w-4" /> {t("settings.deleteConfirm")}</label>
          <ConfirmButton message={t("settings.deleteFinal")} className="btn-danger">{t("settings.deleteAccount")}</ConfirmButton>
        </form>
      </section>
    </>
  );
}
