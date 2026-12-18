"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { remainingToPay } from "@/lib/money";
import { ACTIVE_STATUSES, isActiveStatus, isOverlapDbError } from "@/lib/scheduling";
import { momentForDay, zonedToUtc } from "@/lib/tz";
import { appointmentSchema, APPOINTMENT_STATUSES, paymentSchema } from "@/lib/validation";
import { fail, ok, parseForm } from "./flow";
import { requireContext } from "./session";

async function hasConflict(businessId: string, start: Date, end: Date, ignoreId?: string) {
  const c = await db.appointment.findFirst({
    where: {
      businessId,
      id: ignoreId ? { not: ignoreId } : undefined,
      status: { in: [...ACTIVE_STATUSES] },
      startAt: { lt: end },
      endAt: { gt: start },
    },
    select: { id: true },
  });
  return !!c;
}

async function refreshLastVisit(businessId: string, clientId: string) {
  const last = await db.appointment.findFirst({
    where: { businessId, clientId, status: "COMPLETED" },
    orderBy: { startAt: "desc" },
    select: { startAt: true },
  });
  await db.client.updateMany({ where: { id: clientId, businessId }, data: { lastVisitAt: last?.startAt ?? null } });
}

function revalidateAll() {
  revalidatePath("/calendar");
  revalidatePath("/dashboard");
  revalidatePath("/finance");
  revalidatePath("/clients");
}

export async function createAppointment(fd: FormData) {
  const ctx = await requireContext();
  const back = "/appointments/new";
  const d = parseForm(appointmentSchema, fd, back);
  const backWithDate = `${back}?date=${d.date}`;

  const [client, service] = await Promise.all([
    db.client.findFirst({ where: { id: d.clientId, businessId: ctx.businessId }, select: { id: true } }),
    db.service.findFirst({ where: { id: d.serviceId, businessId: ctx.businessId, isActive: true } }),
  ]);
  if (!client || !service) fail(backWithDate, "notFound");

  const startAt = zonedToUtc(d.date, d.time, ctx.tz);
  const endAt = new Date(startAt.getTime() + d.duration * 60000);
  if (isActiveStatus(d.status) && (await hasConflict(ctx.businessId, startAt, endAt))) fail(backWithDate, "conflict");

  let createdId: string | null = null;
  let code: string | null = null;
  try {
    const a = await db.appointment.create({
      data: {
        businessId: ctx.businessId,
        clientId: d.clientId,
        serviceId: d.serviceId,
        startAt,
        endAt,
        price: d.price,
        materialCost: service.materialCost, // снимок себестоимости
        discount: d.discount,
        prepayment: d.prepayment,
        status: d.status,
        notes: d.notes,
      },
    });
    createdId = a.id;
  } catch (e) {
    if (isOverlapDbError(e)) code = "conflict";
    else throw e;
  }
  if (code || !createdId) fail(backWithDate, code ?? "invalid");

  await refreshLastVisit(ctx.businessId, d.clientId);
  revalidateAll();
  redirect(`/appointments/${createdId}?ok=1`);
}

export async function updateAppointment(fd: FormData) {
  const ctx = await requireContext();
  const id = String(fd.get("id") ?? "");
  const back = `/appointments/${id}`;
  const d = parseForm(appointmentSchema, fd, back);

  const existing = await db.appointment.findFirst({ where: { id, businessId: ctx.businessId } });
  if (!existing) fail("/calendar", "notFound");
  const [client, service] = await Promise.all([
    db.client.findFirst({ where: { id: d.clientId, businessId: ctx.businessId }, select: { id: true } }),
    db.service.findFirst({ where: { id: d.serviceId, businessId: ctx.businessId } }),
  ]);
  if (!client || !service) fail(back, "notFound");

  const startAt = zonedToUtc(d.date, d.time, ctx.tz);
  const endAt = new Date(startAt.getTime() + d.duration * 60000);
  if (isActiveStatus(d.status) && (await hasConflict(ctx.businessId, startAt, endAt, id))) fail(back, "conflict");

  let code: string | null = null;
  try {
    await db.appointment.updateMany({
      where: { id, businessId: ctx.businessId },
      data: {
        clientId: d.clientId,
        serviceId: d.serviceId,
        startAt,
        endAt,
        price: d.price,
        discount: d.discount,
        prepayment: d.prepayment,
        status: d.status,
        notes: d.notes ?? null,
        // себестоимость пересчитывается только при смене услуги
        ...(existing.serviceId !== d.serviceId ? { materialCost: service.materialCost } : {}),
      },
    });
  } catch (e) {
    if (isOverlapDbError(e)) code = "conflict";
    else throw e;
  }
  if (code) fail(back, code);

  await refreshLastVisit(ctx.businessId, d.clientId);
  if (existing.clientId !== d.clientId) await refreshLastVisit(ctx.businessId, existing.clientId);
  revalidateAll();
  ok(back);
}

export async function setAppointmentStatus(fd: FormData) {
  const ctx = await requireContext();
  const id = String(fd.get("id") ?? "");
  const status = String(fd.get("status") ?? "");
  const back = `/appointments/${id}`;
  if (!(APPOINTMENT_STATUSES as readonly string[]).includes(status)) fail(back, "invalid");

  const a = await db.appointment.findFirst({ where: { id, businessId: ctx.businessId } });
  if (!a) fail("/calendar", "notFound");
  if (isActiveStatus(status) && !isActiveStatus(a.status) && (await hasConflict(ctx.businessId, a.startAt, a.endAt, id))) {
    fail(back, "conflict");
  }
  try {
    await db.appointment.updateMany({
      where: { id, businessId: ctx.businessId },
      data: { status: status as (typeof APPOINTMENT_STATUSES)[number] },
    });
  } catch (e) {
    if (isOverlapDbError(e)) fail(back, "conflict");
    throw e;
  }
  await refreshLastVisit(ctx.businessId, a.clientId);
  revalidateAll();
  ok(back);
}

export async function deleteAppointment(fd: FormData) {
  const ctx = await requireContext();
  const id = String(fd.get("id") ?? "");
  const a = await db.appointment.findFirst({ where: { id, businessId: ctx.businessId } });
  if (!a) fail("/calendar", "notFound");
  // Запись с платежами удалять нельзя — это испортит финансовый учёт; её можно отменить
  const payments = await db.payment.count({ where: { businessId: ctx.businessId, appointmentId: id } });
  if (payments > 0) fail(`/appointments/${id}`, "hasPayments");
  await db.appointment.deleteMany({ where: { id, businessId: ctx.businessId } });
  await refreshLastVisit(ctx.businessId, a.clientId);
  revalidateAll();
  redirect("/calendar");
}

export async function addAppointmentPayment(fd: FormData) {
  const ctx = await requireContext();
  const back = `/appointments/${String(fd.get("appointmentId") ?? "")}`;
  const p = parseForm(paymentSchema, fd, back);

  const code = await db.$transaction(async (tx) => {
    // Блокируем строку записи: параллельные платежи по одной записи выполняются по очереди,
    // поэтому проверка остатка и создание платежа не могут разойтись (нет переплаты)
    const locked = await tx.$queryRaw<{ id: string }[]>`
      SELECT "id" FROM "Appointment" WHERE "id" = ${p.appointmentId} AND "businessId" = ${ctx.businessId} FOR UPDATE`;
    if (locked.length === 0) return "notFound";
    const a = await tx.appointment.findFirst({ where: { id: p.appointmentId, businessId: ctx.businessId } });
    if (!a) return "notFound";
    const paid = (await tx.payment.aggregate({ where: { businessId: ctx.businessId, appointmentId: a.id }, _sum: { amount: true } }))._sum.amount ?? 0;

    if (p.paymentType === "REFUND") {
      if (p.amount > paid) return "refundTooBig";
    } else {
      if (p.paymentType === "FINAL" && a.status !== "COMPLETED") return "finalNeedsCompleted";
      if (p.amount > remainingToPay(a.price, a.discount, paid)) return "overpay";
    }

    await tx.payment.create({
      data: {
        businessId: ctx.businessId,
        appointmentId: a.id,
        paymentType: p.paymentType,
        amount: p.paymentType === "REFUND" ? -p.amount : p.amount,
        paymentDate: momentForDay(p.date, ctx.tz),
        note: p.note,
      },
    });
    return null;
  });

  if (code === "notFound") fail("/calendar", code);
  if (code) fail(back, code);
  revalidateAll();
  ok(back);
}

export async function deleteAppointmentPayment(fd: FormData) {
  const ctx = await requireContext();
  const paymentId = String(fd.get("paymentId") ?? "");
  const appointmentId = String(fd.get("appointmentId") ?? "");
  await db.payment.deleteMany({ where: { id: paymentId, businessId: ctx.businessId, appointmentId } });
  revalidateAll();
  ok(`/appointments/${appointmentId}`);
}

