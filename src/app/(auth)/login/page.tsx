import Link from "next/link";
import { getAuthLocale, makeT } from "@/i18n";
import { Banner, Field } from "@/components/ui";
import { login } from "@/server/auth-actions";

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ error?: string; reset?: string }> }) {
  const sp = await searchParams;
  const t = makeT(await getAuthLocale());
  return (
    <form action={login} className="card space-y-4">
      <h1 className="text-xl font-bold text-brand">{t("auth.loginTitle")}</h1>
      <Banner error={sp.error} t={t} />
      {sp.reset ? <div className="rounded-xl bg-emerald-50 p-3 text-sm text-emerald-700">{t("auth.resetDone")}</div> : null}
      <Field label={t("auth.email")}>
        <input name="email" type="email" autoComplete="email" className="input" required />
      </Field>
      <Field label={t("auth.password")}>
        <input name="password" type="password" autoComplete="current-password" className="input" required />
      </Field>
      <button className="btn w-full">{t("auth.login")}</button>
      <div className="flex justify-between text-sm">
        <Link href="/register" className="text-accent">{t("auth.toRegister")}</Link>
        <Link href="/forgot-password" className="text-slate-500">{t("auth.forgot")}</Link>
      </div>
    </form>
  );
}
