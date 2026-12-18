import { Banner, PageTitle } from "@/components/ui";
import { requireContext } from "@/server/session";
import { createService } from "@/server/service-actions";
import { ServiceForm } from "../service-form";

export default async function NewServicePage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const sp = await searchParams;
  const { t } = await requireContext();
  return (
    <>
      <PageTitle>{t("services.new")}</PageTitle>
      <Banner error={sp.error} t={t} />
      <ServiceForm t={t} action={createService} />
    </>
  );
}
