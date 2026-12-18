"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { canAddClient } from "@/lib/plans";
import { ymdToDate } from "@/lib/tz";
import { clientSchema } from "@/lib/validation";
import { fail, ok, parseForm } from "./flow";
import { requireContext } from "./session";

export async function createClient(fd: FormData) {
  const ctx = await requireContext();
  const d = parseForm(clientSchema, fd, "/clients/new");

  const result = await db.$transaction(async (tx) => {
    // Блокировка строки бизнеса: параллельные добавления выстраиваются в очередь, лимит тарифа не обойти
    await tx.$queryRaw`SELECT "id" FROM "Business" WHERE "id" = ${ctx.businessId} FOR UPDATE`;
    const count = await tx.client.count({ where: { businessId: ctx.businessId } });
    if (!canAddClient(ctx.plan, count)) return { ok: false as const, error: "planLimit" as const };
    const c = await tx.client.create({
      data: {
        businessId: ctx.businessId,
        name: d.name,
        phone: d.phone,
        birthday: d.birthday ? ymdToDate(d.birthday) : null,
        notes: d.notes,
        preferences: d.preferences,
        consentAt: d.consent ? new Date() : null,
      },
    });
   return { ok: true as const, id: c.id };
  });

  if (!result.ok) fail("/clients/new", result.error);
  revalidatePath("/clients");
  redirect(`/clients/${result.id}?ok=1`);
}

export async function updateClient(fd: FormData) {
  const ctx = await requireContext();
  const id = String(fd.get("id") ?? "");
  const back = `/clients/${id}`;
  const d = parseForm(clientSchema, fd, back);
  const existing = await db.client.findFirst({ where: { id, businessId: ctx.businessId } });
  if (!existing) fail("/clients", "notFound");

  const grant = d.consent && (!existing.consentAt || !!existing.consentRevokedAt);
  await db.client.updateMany({
    where: { id, businessId: ctx.businessId },
    data: {
      name: d.name,
      phone: d.phone,
      birthday: d.birthday ? ymdToDate(d.birthday) : null,
      notes: d.notes ?? null,
      preferences: d.preferences ?? null,
      ...(grant ? { consentAt: new Date(), consentRevokedAt: null } : {}),
    },
  });
  revalidatePath("/clients");
  ok(back);
}

/** Отзыв согласия: клиент исключается из маркетинговых сегментов */
export async function revokeConsent(fd: FormData) {
  const ctx = await requireContext();
  const id = String(fd.get("id") ?? "");
  await db.client.updateMany({
    where: { id, businessId: ctx.businessId, consentAt: { not: null } },
    data: { consentRevokedAt: new Date() },
  });
  revalidatePath("/clients");
  ok(`/clients/${id}`);
}

/** Полное удаление — только для клиента без истории записей (иначе пострадает финансовый учёт) */
export async function deleteClient(fd: FormData) {
  const ctx = await requireContext();
  const id = String(fd.get("id") ?? "");
  const used = await db.appointment.count({ where: { businessId: ctx.businessId, clientId: id } });
  if (used > 0) fail(`/clients/${id}`, "clientHasHistory");
  await db.client.deleteMany({ where: { id, businessId: ctx.businessId } });
  revalidatePath("/clients");
  redirect("/clients");
}

/** Стирание персональных данных клиента с сохранением обезличенной истории записей и платежей */
export async function anonymizeClient(fd: FormData) {
  const ctx = await requireContext();
  const id = String(fd.get("id") ?? "");
  const exists = await db.client.findFirst({ where: { id, businessId: ctx.businessId }, select: { id: true } });
  if (!exists) fail("/clients", "notFound");
  await db.$transaction([
    db.clientPhoto.deleteMany({ where: { clientId: id, businessId: ctx.businessId } }),
    db.client.updateMany({
      where: { id, businessId: ctx.businessId },
      data: {
        name: ctx.t("clients.erasedName"),
        phone: "",
        birthday: null,
        notes: null,
        preferences: null,
        consentRevokedAt: new Date(),
      },
    }),
  ]);
  revalidatePath("/clients");
  ok(`/clients/${id}`);
}
