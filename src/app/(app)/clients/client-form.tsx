import type { TFn } from "@/i18n";
import { Field } from "@/components/ui";

type Defaults = { name?: string; phone?: string; birthday?: Date | null; notes?: string | null; preferences?: string | null };

export function ClientForm({
  t, action, defaults = {}, id, needsConsent,
}: { t: TFn; action: (fd: FormData) => Promise<void>; defaults?: Defaults; id?: string; needsConsent: boolean }) {
  return (
    <form action={action} className="card space-y-4">
      {id ? <input type="hidden" name="id" value={id} /> : null}
      <Field label={t("clients.name")}>
        <input name="name" className="input" defaultValue={defaults.name} required maxLength={120} />
      </Field>
      <Field label={t("clients.phone")}>
        <input name="phone" type="tel" inputMode="tel" className="input" defaultValue={defaults.phone} placeholder="+7 701 000 00 00" required />
      </Field>
      <Field label={t("clients.birthday")}>
        <input name="birthday" type="date" className="input" defaultValue={defaults.birthday ? defaults.birthday.toISOString().slice(0, 10) : ""} />
      </Field>
      <Field label={t("clients.preferences")}>
        <textarea name="preferences" className="input" rows={2} defaultValue={defaults.preferences ?? ""} maxLength={2000} />
      </Field>
      <Field label={t("clients.notes")}>
        <textarea name="notes" className="input" rows={2} defaultValue={defaults.notes ?? ""} maxLength={2000} />
      </Field>
      {needsConsent ? (
        <label className="flex items-start gap-2 text-sm">
          <input type="checkbox" name="consent" className="mt-0.5 h-4 w-4" />
          <span>{t("clients.consentLabel")}</span>
        </label>
      ) : null}
      <button className="btn w-full md:w-auto">{t("common.save")}</button>
    </form>
  );
}
