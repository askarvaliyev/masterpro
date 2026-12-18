import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { formatMoney, grossProfit } from "@/lib/money";
import { Banner, PageTitle } from "@/components/ui";
import { ConfirmButton } from "@/components/confirm-button";
import { requireContext } from "@/server/session";
import { deleteService, updateService } from "@/server/service-actions";
import { ServiceForm } from "../service-form";

export default async function EditServicePage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ error?: string }> }) {
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  const { t, businessId, currency, locale } = await requireContext();
  const s = await db.service.findFirst({ where: { id, businessId } });
  if (!s) notFound();

  return (
    <>
      <PageTitle>{s.name}</PageTitle>
      <Banner error={sp.error} t={t} />
      <p className="mb-3 text-sm text-slate-500">
        {t("services.gross")}: <b>{formatMoney(grossProfit(s.price, s.materialCost), currency, locale)}</b> · {t("services.priceNote")}
      </p>
      <ServiceForm t={t} action={updateService} defaults={s} id={s.id} />
      <form action={deleteService} className="mt-4">
        <input type="hidden" name="id" value={s.id} />
        <ConfirmButton message={t("common.confirmDelete")} className="btn-danger">{t("common.delete")}</ConfirmButton>
      </form>
    </>
  );
}
