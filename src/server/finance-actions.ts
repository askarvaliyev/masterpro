"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { momentForDay, ymdToDate } from "@/lib/tz";
import { expenseSchema, incomeSchema } from "@/lib/validation";
import { fail, ok, parseForm } from "./flow";
import { requireContext } from "./session";

const BACK = "/finance";
const refresh = () => {
  revalidatePath("/finance");
  revalidatePath("/dashboard");
};

export async function addIncome(fd: FormData) {
  const ctx = await requireContext();
  const d = parseForm(incomeSchema, fd, BACK);
  await db.payment.create({
    data: { businessId: ctx.businessId, paymentType: d.paymentType, amount: d.amount, paymentDate: momentForDay(d.date, ctx.tz), note: d.note },
  });
  refresh();
  ok(BACK);
}

export async function updateIncome(fd: FormData) {
  const ctx = await requireContext();
  const id = String(fd.get("id") ?? "");
  const d = parseForm(incomeSchema, fd, BACK);
  // редактируются только поступления без привязки к записи; платежи по записям правятся в карточке записи
  const r = await db.payment.updateMany({
    where: { id, businessId: ctx.businessId, appointmentId: null },
    data: { paymentType: d.paymentType, amount: d.amount, paymentDate: momentForDay(d.date, ctx.tz), note: d.note ?? null },
  });
  if (r.count === 0) fail(BACK, "notFound");
  refresh();
  ok(BACK);
}

export async function deleteIncome(fd: FormData) {
  const ctx = await requireContext();
  const id = String(fd.get("id") ?? "");
  await db.payment.deleteMany({ where: { id, businessId: ctx.businessId, appointmentId: null } });
  refresh();
  ok(BACK);
}

export async function addExpense(fd: FormData) {
  const ctx = await requireContext();
  const d = parseForm(expenseSchema, fd, BACK);
  await db.expense.create({
    data: { businessId: ctx.businessId, category: d.category, amount: d.amount, date: ymdToDate(d.date), description: d.description },
  });
  refresh();
  ok(BACK);
}

export async function updateExpense(fd: FormData) {
  const ctx = await requireContext();
  const id = String(fd.get("id") ?? "");
  const d = parseForm(expenseSchema, fd, BACK);
  const r = await db.expense.updateMany({
    where: { id, businessId: ctx.businessId },
    data: { category: d.category, amount: d.amount, date: ymdToDate(d.date), description: d.description ?? null },
  });
  if (r.count === 0) fail(BACK, "notFound");
  refresh();
  ok(BACK);
}

export async function deleteExpense(fd: FormData) {
  const ctx = await requireContext();
  const id = String(fd.get("id") ?? "");
  await db.expense.deleteMany({ where: { id, businessId: ctx.businessId } });
  refresh();
  ok(BACK);
}
