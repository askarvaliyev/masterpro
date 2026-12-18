import Link from "next/link";
import { getAuthLocale, makeT } from "@/i18n";
import { Banner, Field } from "@/components/ui";
import { register } from "@/server/auth-actions";

export default async function RegisterPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const sp = await searchParams;
  const t = makeT(await getAuthLocale());
  return (
    <form action={register} className="card space-y-4">
      <h1 className="text-xl font-bold text-brand">{t("auth.registerTitle")}</h1>
      <p className="text-sm text-slate-500">{t("auth.trialNote")}</p>
      <Banner error={sp.error} t={t} />
      <Field label={t("auth.yourName")}>
        <input name="name" className="input" autoComplete="name" required minLength={2} />
      </Field>
      <Field label={t("settings.studio")}>
        <input name="studio" className="input" required minLength={2} />
      </Field>
      <Field label={t("settings.city")}>
        <input name="city" className="input" />
      </Field>
      <Field label={t("auth.email")}>
        <input name="email" type="email" className="input" autoComplete="email" required />
      </Field>
      <Field label={t("auth.passwordNew")}>
        <input name="password" type="password" className="input" autoComplete="new-password" required minLength={8} />
      </Field>
      <button className="btn w-full">{t("auth.register")}</button>
      <div className="text-center text-sm">
        <Link href="/login" className="text-accent">{t("auth.toLogin")}</Link>
      </div>
    </form>
  );
}
