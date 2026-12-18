import { getAuthLocale, makeT } from "@/i18n";
import { Banner, Field } from "@/components/ui";
import { resetPassword } from "@/server/auth-actions";

export default async function ResetPage({ searchParams }: { searchParams: Promise<{ error?: string; token?: string }> }) {
  const sp = await searchParams;
  const t = makeT(await getAuthLocale());
  return (
    <form action={resetPassword} className="card space-y-4">
      <h1 className="text-xl font-bold text-brand">{t("auth.resetTitle")}</h1>
      <Banner error={sp.error} t={t} />
      <input type="hidden" name="token" value={sp.token ?? ""} />
      <Field label={t("auth.passwordNew")}>
        <input name="password" type="password" className="input" autoComplete="new-password" required minLength={8} />
      </Field>
      <button className="btn w-full">{t("common.save")}</button>
    </form>
  );
}
