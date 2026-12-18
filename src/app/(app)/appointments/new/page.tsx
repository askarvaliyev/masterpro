import Link from "next/link";
import { db } from "@/lib/db";
import { ymdInTz } from "@/lib/tz";
import { Banner, PageTitle } from "@/components/ui";
import { requireContext } from "@/server/session";
import { createAppointment } from "@/server/appointment-actions";
import { AppointmentForm } from "../appointment-form";

export default async function NewAppointmentPage({ searchParams }: { searchParams: Promise<{ date?: string; clientId?: string; error?: string }> }) {
  const sp = await searchParams;
  const { t, businessId, tz } = await requireContext();
  const [clients, services] = await Promise.all([
    db.client.findMany({ where: { businessId }, orderBy: { name: "asc" }, select: { id: true, name: true, phone: true } }),
    db.service.findMany({ where: { businessId, isActive: true }, orderBy: { name: "asc" }, select: { id: true, name: true, price: true, duration: true } }),
  ]);

  const date = /^\d{4}-\d{2}-\d{2}$/.test(sp.date ?? "") ? sp.date! : ymdInTz(new Date(), tz);

  if (clients.length === 0 || services.length === 0) {
    return (
      <>
        <PageTitle>{t("calendar.newAppointment")}</PageTitle>
        <div className="card space-y-3 text-sm">
          <p>{t("appointment.needData")}</p>
          <div className="flex flex-wrap gap-2">
            {services.length === 0 ? <Link href="/services/new" className="btn">{t("services.addFirst")}</Link> : null}
            {clients.length === 0 ? <Link href="/clients/new" className="btn">{t("clients.new")}</Link> : null}
          </div>
        </div>
      </>
    );
  }

  return (
    <>
      <PageTitle>{t("calendar.newAppointment")}</PageTitle>
      <Banner error={sp.error} t={t} />
      <AppointmentForm
        t={t}
        action={createAppointment}
        clients={clients}
        services={services}
        defaults={{ date, time: "10:00", clientId: sp.clientId, status: "CONFIRMED" }}
      />
    </>
  );
}
