"use client";

import { useState } from "react";

type Svc = { id: string; name: string; price: number; duration: number };

/** Выбор услуги: при смене подставляет цену и длительность (их можно поправить вручную) */
export function ServiceFields({
  services,
  initial,
  labels,
}: {
  services: Svc[];
  initial: { serviceId?: string; price?: number; duration?: number };
  labels: { service: string; price: string; duration: string };
}) {
  const first = services.find((s) => s.id === initial.serviceId) ?? services[0];
  const [serviceId, setServiceId] = useState(first?.id ?? "");
  const [price, setPrice] = useState(initial.price ?? first?.price ?? 0);
  const [duration, setDuration] = useState(initial.duration ?? first?.duration ?? 60);

  return (
    <>
      <label className="block">
        <span className="label">{labels.service}</span>
        <select
          name="serviceId"
          className="input"
          value={serviceId}
          onChange={(e) => {
            setServiceId(e.target.value);
            const s = services.find((x) => x.id === e.target.value);
            if (s) {
              setPrice(s.price);
              setDuration(s.duration);
            }
          }}
          required
        >
          {services.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </select>
      </label>
      <div className="grid grid-cols-2 gap-3">
        <label className="block">
          <span className="label">{labels.price}</span>
          <input name="price" type="number" min={0} className="input" value={price} onChange={(e) => setPrice(Number(e.target.value))} required />
        </label>
        <label className="block">
          <span className="label">{labels.duration}</span>
          <input name="duration" type="number" min={5} step={5} className="input" value={duration} onChange={(e) => setDuration(Number(e.target.value))} required />
        </label>
      </div>
    </>
  );
}
