import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { formatMoney, grossProfit, netPrice, remainingToPay } from "@/lib/money";
import { formatYmd, hmInTz, ymdInTz } from "@/lib/tz";
import { whatsappLink } from "@/lib/phone";
import { APPOINTMENT_STATUSES } from "@/lib/validation";
import { makeT } from "@/i18n";
import { Banner, Field, PageTitle, Stat, StatusBadge } from "@/components/ui";
import { ConfirmButton } from "@/components/confirm-button";
import { CopyButton } from "@/components/copy-button";
import { requireContext } from "@/server/session";
import {
  addAppointmentPayment, deleteAppointment, deleteAppointmentPayment, setAppointmentStatus, updateAppointment,
} from "@/server/appointment-actions";
import { AppointmentForm } from "../appointment-form";

export default async function AppointmentPage({
  params, searchParams,
}: { params: Promise<{ id: string }>; searchParams: Promise<{ error?: string; ok?: string; mlang?: string }> }) {
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  const { t, businessId, currency, locale, tz, plan, user, business } = await requireContext();

  const a = await db.appointment.findFirst({
    where: { id, businessId },
    include: { client: true, service: true, payments: { orderBy: { paymentDate: "asc" } } },
  });
  if (!a) notFound();

  const [clients, activeServices] = await Promise.all([
    db.client.findMany({ where: { businessId }, orderBy: { name: "asc" }, select: { id: true, name: true, phone: true } }),
    db.service.findMany({ where: { businessId, OR: [{ isActive: true }, { id: a.serviceId }] }, orderBy: { name: "asc" }, select: { id: true, name: true, price: true, duration: true } }),
  ]);

  const money = (n: number) => formatMoney(n, currency, locale);
  const paid = a.payments.reduce((s, p) => s + p.amount, 0);
  const remaining = remainingToPay(a.price, a.discount, paid);
  const dateYmd = ymdInTz(a.startAt, tz);
  const today = ymdInTz(new Date(), tz);
  const durationMin = Math.round((a.endAt.getTime() - a.startAt.getTime()) / 60000);

  // Сообщения клиенту (тариф PRO)
  const mlang = sp.mlang === "kk" ? "kk" : sp.mlang === "ru" ? "ru" : locale;
  const tm = makeT(mlang);
  const vars = { name: a.client.name, studio: business.name, master: user.name, date: formatYmd(dateYmd), time: hmInTz(a.startAt, tz), service: a.service.name };
  const messages = (["confirm", "reminder", "thanks"] as const).map((k) => ({ key: k, text: tm(`tpl.${k}`, vars) }));

  return (
    <>
      <PageTitle>{a.client.name}</PageTitle>
      <Banner error={sp.error} ok={sp.ok} t={t} />

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <StatusBadge status={a.status} t={t} />
        <Link href={`/clients/${a.clientId}`} className="text-sm text-accent">{t("appointment.toClient")}</Link>
      </div>

      <div className="mb-4 grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat label={t("appointment.toPay")} value={money(netPrice(a.price, a.discount))} />
        <Stat label={t("appointment.paid")} value={money(paid)} />
        <Stat label={t("appointment.remaining")} value={money(remaining)} />
        <Stat label={t("appointment.gross")} value={money(netPrice(a.price, a.discount) - a.materialCost)} hint={t("appointment.grossHint")} />
      </div>

      <div className="mb-4 flex flex-wrap gap-2">
        {APPOINTMENT_STATUSES.filter((s) => s !== a.status).map((s) => (
          <form key={s} action={setAppointmentStatus}>
            <input type="hidden" name="id" value={a.id} />
            <input type="hidden" name="status" value={s} />
            <button className="btn-ghost">{t(`status.${s}`)}</button>
          </form>
        ))}
      </div>

      <AppointmentForm
        t={t}
        action={updateAppointment}
        id={a.id}
        clients={clients}
        services={activeServices}
        defaults={{
          clientId: a.clientId, serviceId: a.serviceId, date: dateYmd, time: hmInTz(a.startAt, tz), duration: durationMin,
          price: a.price, discount: a.discount, prepayment: a.prepayment, status: a.status, notes: a.notes,
        }}
      />

      <h2 className="mb-2 mt-6 text-lg font-semibold text-brand">{t("appointment.payments")}</h2>
      <p className="mb-2 text-xs text-slate-500">{t("appointment.paymentsHint")}</p>
      {a.payments.length === 0 ? (
        <div className="card text-sm text-slate-500">{t("appointment.noPayments")}</div>
      ) : (
        <ul className="space-y-2">
          {a.payments.map((p) => (
            <li key={p.id} className="card flex items-center justify-between gap-3">
              <div>
                <div className="text-sm font-medium">{t(`payType.${p.paymentType}`)}</div>
                <div className="text-xs text-slate-500">{formatYmd(ymdInTz(p.paymentDate, tz))}{p.note ? ` · ${p.note}` : ""}</div>
              </div>
              <div className="flex items-center gap-3">
                <span className={`font-semibold ${p.amount < 0 ? "text-red-600" : ""}`}>{money(p.amount)}</span>
                <form action={deleteAppointmentPayment}>
                  <input type="hidden" name="paymentId" value={p.id} />
                  <input type="hidden" name="appointmentId" value={a.id} />
                  <ConfirmButton message={t("common.confirmDelete")} className="text-sm text-red-600">{t("common.delete")}</ConfirmButton>
                </form>
              </div>
            </li>
          ))}
        </ul>
      )}

      <form action={addAppointmentPayment} className="card mt-3 space-y-3">
        <input type="hidden" name="appointmentId" value={a.id} />
        <div className="grid grid-cols-2 gap-3">
          <Field label={t("appointment.payType")}>
            <select name="paymentType" className="input" defaultValue={a.status === "COMPLETED" ? "FINAL" : "PREPAYMENT"}>
              <option value="PREPAYMENT">{t("payType.PREPAYMENT")}</option>
              <option value="FINAL">{t("payType.FINAL")}</option>
              <option value="REFUND">{t("payType.REFUND")}</option>
            </select>
          </Field>
          <Field label={t("finance.amount")}>
            <input name="amount" type="number" min={1} className="input" defaultValue={remaining || undefined} required />
          </Field>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Field label={t("appointment.date")}>
            <input name="date" type="date" className="input" defaultValue={today} required />
          </Field>
          <Field label={t("finance.note")}>
            <input name="note" className="input" maxLength={300} />
          </Field>
        </div>
        <button className="btn">{t("appointment.addPayment")}</button>
      </form>

      {plan === "PRO" && a.client.phone ? (
        <>
          <div className="mb-2 mt-6 flex items-center justify-between">
            <h2 className="text-lg font-semibold text-brand">{t("appointment.messages")}</h2>
            <div className="flex gap-2 text-sm">
              <Link href={`/appointments/${a.id}?mlang=ru`} className={mlang === "ru" ? "font-bold text-brand" : "text-slate-500"}>RU</Link>
              <Link href={`/appointments/${a.id}?mlang=kk`} className={mlang === "kk" ? "font-bold text-brand" : "text-slate-500"}>ҚАЗ</Link>
            </div>
          </div>
          <ul className="space-y-2">
            {messages.map((m) => (
              <li key={m.key} className="card space-y-2">
                <div className="text-xs font-semibold uppercase text-slate-400">{t(`tplName.${m.key}`)}</div>
                <p className="whitespace-pre-wrap text-sm">{m.text}</p>
                <div className="flex gap-2">
                  <CopyButton text={m.text} label={t("common.copy")} doneLabel={t("common.copied")} />
                  <a href={whatsappLink(a.client.phone, m.text)} target="_blank" rel="noopener noreferrer" className="btn-accent">WhatsApp</a>
                </div>
              </li>
            ))}
          </ul>
        </>
      ) : null}

      <form action={deleteAppointment} className="mt-8">
        <input type="hidden" name="id" value={a.id} />
        <ConfirmButton message={t("common.confirmDelete")} className="btn-danger">{t("common.delete")}</ConfirmButton>
      </form>
      <p className="mt-1 text-xs text-slate-500">{t("appointment.deleteHint")}</p>
    </>
  );
}
