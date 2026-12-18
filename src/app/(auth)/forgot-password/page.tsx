import Link from "next/link";
import { getAuthLocale, makeT } from "@/i18n";
import { Banner, Field } from "@/components/ui";
import { requestPasswordReset } from "@/server/auth-actions";

export default async function ForgotPage({ searchParams }: { searchParams: Promise<{ error?: string; sent?: string }> }) {
  const sp = await searchParams;
  const t = makeT(await getAuthLocale());
  return (
    <form action={requestPasswordReset} className="card space-y-4">
      <h1 className="text-xl font-bold text-brand">{t("auth.forgotTitle")}</h1>
      <Banner error={sp.error} t={t} />
      {sp.sent ? <div className="rounded-xl bg-emerald-50 p-3 text-sm text-emerald-700">{t("auth.resetSent")}</div> : null}
      <Field label={t("auth.email")}>
        <input name="email" type="email" className="input" required />
      </Field>
      <button className="btn w-full">{t("auth.sendLink")}</button>
      <div className="text-center text-sm">
        <Link href="/login" className="text-accent">{t("auth.toLogin")}</Link>
      </div>
    </form>
  );
}
