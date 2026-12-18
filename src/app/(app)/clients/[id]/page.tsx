import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { formatMoney, netPrice } from "@/lib/money";
import { formatYmd, hmInTz, ymdInTz } from "@/lib/tz";
import { whatsappLink } from "@/lib/phone";
import { Banner, PageTitle, Stat, StatusBadge } from "@/components/ui";
import { ConfirmButton } from "@/components/confirm-button";
import { requireContext } from "@/server/session";
import { anonymizeClient, deleteClient, revokeConsent, updateClient } from "@/server/client-actions";
import { hasActiveConsent } from "@/server/segments";
import { ClientForm } from "../client-form";

export default async function ClientPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ error?: string; ok?: string }> }) {
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  const { t, businessId, currency, locale, tz, plan } = await requireContext();

  const client = await db.client.findFirst({ where: { id, businessId } });
  if (!client) notFound();

  const [completed, first, spent, history, total] = await Promise.all([
    db.appointment.count({ where: { businessId, clientId: id, status: "COMPLETED" } }),
    db.appointment.findFirst({ where: { businessId, clientId: id, status: "COMPLETED" }, orderBy: { startAt: "asc" }, select: { startAt: true } }),
    db.payment.aggregate({ where: { businessId, appointment: { clientId: id } }, _sum: { amount: true } }),
    db.appointment.findMany({
      where: { businessId, clientId: id },
      orderBy: { startAt: "desc" },
      take: plan === "PRO" ? 200 : 5, // полная история — в тарифе PRO
      include: { service: { select: { name: true } } },
    }),
    db.appointment.count({ where: { businessId, clientId: id } }),
  ]);

  const consent = hasActiveConsent(client);
  const money = (n: number) => formatMoney(n, currency, locale);
  const erased = !client.phone;

  return (
    <>
      <PageTitle>{client.name}</PageTitle>
      <Banner error={sp.error} ok={sp.ok} t={t} />

      <div className="mb-4 grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat label={t("clients.visits")} value={completed} />
        <Stat label={t("clients.totalSpent")} value={money(spent._sum.amount ?? 0)} />
        <Stat label={t("clients.firstVisit")} value={first ? formatYmd(ymdInTz(first.startAt, tz)) : "—"} />
        <Stat label={t("clients.lastVisit")} value={client.lastVisitAt ? formatYmd(ymdInTz(client.lastVisitAt, tz)) : "—"} />
      </div>

      <div className="mb-4 flex flex-wrap gap-2">
        <Link href={`/appointments/new?clientId=${client.id}`} className="btn">{t("calendar.newAppointment")}</Link>
        {client.phone ? (
          <a href={whatsappLink(client.phone, "")} target="_blank" rel="noopener noreferrer" className="btn-accent">WhatsApp</a>
        ) : null}
      </div>

      <div className="mb-2 text-sm">
        {consent ? (
          <span className="badge bg-emerald-100 text-emerald-800">{t("clients.consentGiven")}</span>
        ) : client.consentRevokedAt ? (
          <span className="badge bg-red-100 text-red-700">{t("clients.consentRevoked")}</span>
        ) : (
          <span className="badge bg-amber-100 text-amber-800">{t("clients.consentNone")}</span>
        )}
      </div>

      {!erased ? <ClientForm t={t} action={updateClient} defaults={client} id={client.id} needsConsent={!consent} /> : <p className="card text-sm text-slate-500">{t("clients.erasedNote")}</p>}

      <h2 className="mb-2 mt-6 text-lg font-semibold text-brand">{t("clients.history")}</h2>
      {history.length === 0 ? (
        <div className="card text-sm text-slate-500">{t("clients.noHistory")}</div>
      ) : (
        <ul className="space-y-2">
          {history.map((a) => (
            <li key={a.id}>
              <Link href={`/appointments/${a.id}`} className="card flex items-center justify-between gap-3 hover:border-accent">
                <div className="min-w-0">
                  <div className="truncate text-sm font-medium">{a.service.name}</div>
                  <div className="text-xs text-slate-500">{formatYmd(ymdInTz(a.startAt, tz))} {hmInTz(a.startAt, tz)}</div>
                </div>
                <div className="text-right">
                  <div className="text-sm font-semibold">{money(netPrice(a.price, a.discount))}</div>
                  <StatusBadge status={a.status} t={t} />
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
      {plan === "START" && total > history.length ? <p className="mt-2 text-xs text-slate-500">{t("clients.historyPro")}</p> : null}

      <div className="mt-8 space-y-2 border-t border-slate-200 pt-4">
        {consent ? (
          <form action={revokeConsent}>
            <input type="hidden" name="id" value={client.id} />
            <ConfirmButton message={t("clients.revokeConfirm")} className="btn-ghost">{t("clients.revokeConsent")}</ConfirmButton>
          </form>
        ) : null}
        {total > 0 ? (
          !erased ? (
            <form action={anonymizeClient}>
              <input type="hidden" name="id" value={client.id} />
              <ConfirmButton message={t("clients.eraseConfirm")} className="btn-danger">{t("clients.erase")}</ConfirmButton>
            </form>
          ) : null
        ) : (
          <form action={deleteClient}>
            <input type="hidden" name="id" value={client.id} />
            <ConfirmButton message={t("common.confirmDelete")} className="btn-danger">{t("common.delete")}</ConfirmButton>
          </form>
        )}
        {total > 0 ? <p className="text-xs text-slate-500">{t("clients.eraseHint")}</p> : null}
      </div>
    </>
  );
}
