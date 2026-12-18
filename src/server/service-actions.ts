"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { serviceSchema } from "@/lib/validation";
import { fail, parseForm } from "./flow";
import { requireContext } from "./session";

export async function createService(fd: FormData) {
  const ctx = await requireContext();
  const d = parseForm(serviceSchema, fd, "/services/new");
  await db.service.create({ data: { ...d, businessId: ctx.businessId } });
  revalidatePath("/services");
  redirect("/services");
}

export async function updateService(fd: FormData) {
  const ctx = await requireContext();
  const id = String(fd.get("id") ?? "");
  const back = `/services/${id}`;
  const d = parseForm(serviceSchema, fd, back);
  // Старые записи хранят свой снимок цены, поэтому смена цены их не затрагивает
  const r = await db.service.updateMany({ where: { id, businessId: ctx.businessId }, data: d });
  if (r.count === 0) fail("/services", "notFound");
  revalidatePath("/services");
  redirect("/services");
}

export async function deleteService(fd: FormData) {
  const ctx = await requireContext();
  const id = String(fd.get("id") ?? "");
  const used = await db.appointment.count({ where: { businessId: ctx.businessId, serviceId: id } });
  if (used > 0) fail(`/services/${id}`, "serviceInUse");
  await db.service.deleteMany({ where: { id, businessId: ctx.businessId } });
  revalidatePath("/services");
  redirect("/services");
}
