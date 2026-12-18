import type { TFn } from "@/i18n";
import { Field } from "@/components/ui";
import { ServiceFields } from "@/components/service-fields";
import { APPOINTMENT_STATUSES } from "@/lib/validation";

export type ApptDefaults = {
  clientId?: string;
  serviceId?: string;
  date: string;
  time: string;
  duration?: number;
  price?: number;
  discount?: number;
  prepayment?: number;
  status?: string;
  notes?: string | null;
};

export function AppointmentForm({
  t, action, clients, services, defaults, id,
}: {
  t: TFn;
  action: (fd: FormData) => Promise<void>;
  clients: { id: string; name: string; phone: string }[];
  services: { id: string; name: string; price: number; duration: number }[];
  defaults: ApptDefaults;
  id?: string;
}) {
  return (
    <form action={action} className="card space-y-4">
      {id ? <input type="hidden" name="id" value={id} /> : null}
      <Field label={t("appointment.client")}>
        <select name="clientId" className="input" defaultValue={defaults.clientId} required>
          {clients.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name} {c.phone ? `· ${c.phone}` : ""}
            </option>
          ))}
        </select>
      </Field>
      <ServiceFields
        services={services}
        initial={{ serviceId: defaults.serviceId, price: defaults.price, duration: defaults.duration }}
        labels={{ service: t("appointment.service"), price: t("appointment.price"), duration: t("services.duration") }}
      />
      <div className="grid grid-cols-2 gap-3">
        <Field label={t("appointment.date")}>
          <input name="date" type="date" className="input" defaultValue={defaults.date} required />
        </Field>
        <Field label={t("appointment.time")}>
          <input name="time" type="time" className="input" defaultValue={defaults.time} required />
        </Field>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Field label={t("appointment.discount")}>
          <input name="discount" type="number" min={0} className="input" defaultValue={defaults.discount ?? 0} />
        </Field>
        <Field label={t("appointment.prepayment")}>
          <input name="prepayment" type="number" min={0} className="input" defaultValue={defaults.prepayment ?? 0} />
        </Field>
      </div>
      <Field label={t("appointment.status")}>
        <select name="status" className="input" defaultValue={defaults.status ?? "CONFIRMED"}>
          {APPOINTMENT_STATUSES.map((s) => (
            <option key={s} value={s}>{t(`status.${s}`)}</option>
          ))}
        </select>
      </Field>
      <Field label={t("appointment.notes")}>
        <textarea name="notes" className="input" rows={2} defaultValue={defaults.notes ?? ""} maxLength={1000} />
      </Field>
      <button className="btn w-full md:w-auto">{t("common.save")}</button>
    </form>
  );
}
