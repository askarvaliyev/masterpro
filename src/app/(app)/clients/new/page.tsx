import { Banner, PageTitle } from "@/components/ui";
import { requireContext } from "@/server/session";
import { createClient } from "@/server/client-actions";
import { ClientForm } from "../client-form";

export default async function NewClientPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const sp = await searchParams;
  const { t } = await requireContext();
  return (
    <>
      <PageTitle>{t("clients.new")}</PageTitle>
      <Banner error={sp.error} t={t} />
      <ClientForm t={t} action={createClient} needsConsent />
    </>
  );
}
