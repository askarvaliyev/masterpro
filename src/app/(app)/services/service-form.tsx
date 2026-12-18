import type { TFn } from "@/i18n";
import { Field } from "@/components/ui";

type Defaults = { name?: string; description?: string | null; category?: string | null; price?: number; materialCost?: number; duration?: number; isActive?: boolean };

export function ServiceForm({ t, action, defaults = {}, id }: { t: TFn; action: (fd: FormData) => Promise<void>; defaults?: Defaults; id?: string }) {
  return (
    <form action={action} className="card space-y-4">
      {id ? <input type="hidden" name="id" value={id} /> : null}
      <Field label={t("services.name")}>
        <input name="name" className="input" defaultValue={defaults.name} required maxLength={120} />
      </Field>
      <Field label={t("services.category")}>
        <input name="category" className="input" defaultValue={defaults.category ?? ""} maxLength={80} />
      </Field>
      <Field label={t("services.description")}>
        <textarea name="description" className="input" rows={2} defaultValue={defaults.description ?? ""} maxLength={1000} />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label={t("services.price")}>
          <input name="price" type="number" min={0} className="input" defaultValue={defaults.price ?? 0} required />
        </Field>
        <Field label={t("services.materialCost")}>
          <input name="materialCost" type="number" min={0} className="input" defaultValue={defaults.materialCost ?? 0} required />
        </Field>
      </div>
      <Field label={t("services.duration")}>
        <input name="duration" type="number" min={5} step={5} className="input" defaultValue={defaults.duration ?? 60} required />
      </Field>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" name="isActive" defaultChecked={defaults.isActive ?? true} className="h-4 w-4" />
        {t("services.active")}
      </label>
      <button className="btn w-full md:w-auto">{t("common.save")}</button>
    </form>
  );
}
