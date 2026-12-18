"use server";

import bcrypt from "bcryptjs";
import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { signOut } from "@/auth";
import { db } from "@/lib/db";
import { hmToMin } from "@/lib/analytics";
import { ymdToDate } from "@/lib/tz";
import { changePasswordSchema, dayOffSchema, deleteAccountSchema, hm, profileSchema } from "@/lib/validation";
import { fail, ok, parseForm } from "./flow";
import { requireContext } from "./session";

const BACK = "/settings";

export async function updateProfile(fd: FormData) {
  const ctx = await requireContext();
  const d = parseForm(profileSchema, fd, BACK);
  await db.$transaction([
    db.user.update({
      where: { id: ctx.user.id },
      data: { name: d.name, phone: d.phone ?? null, language: d.language, timezone: d.timezone },
    }),
    db.business.update({
      where: { id: ctx.businessId },
      data: {
        name: d.studio,
        city: d.city ?? null,
        phone: d.phone ?? null,
        currency: d.currency,
        notificationSettings: { inactiveDays: d.inactiveDays },
      },
    }),
  ]);
  (await cookies()).set("lang", d.language === "KK" ? "kk" : "ru", { path: "/", maxAge: 60 * 60 * 24 * 365, sameSite: "lax" });
  revalidatePath("/", "layout");
  ok(BACK);
}

export async function updateSchedule(fd: FormData) {
  const ctx = await requireContext();
  const days: { weekday: number; isWorking: boolean; startTime: string; endTime: string }[] = [];
  const breaks: { weekday: number; startTime: string; endTime: string }[] = [];

  for (let wd = 1; wd <= 7; wd++) {
    const isWorking = fd.get(`wd${wd}_work`) === "on";
    const start = String(fd.get(`wd${wd}_start`) ?? "");
    const end = String(fd.get(`wd${wd}_end`) ?? "");
    if (!hm.safeParse(start).success || !hm.safeParse(end).success) fail(`${BACK}#schedule`, "invalid");
    if (isWorking && hmToMin(end) <= hmToMin(start)) fail(`${BACK}#schedule`, "invalid");
    days.push({ weekday: wd, isWorking, startTime: start, endTime: end });

    const bs = String(fd.get(`wd${wd}_bstart`) ?? "");
    const be = String(fd.get(`wd${wd}_bend`) ?? "");
    if (bs || be) {
      if (!hm.safeParse(bs).success || !hm.safeParse(be).success || hmToMin(be) <= hmToMin(bs)) fail(`${BACK}#schedule`, "invalid");
      if (isWorking && (hmToMin(bs) < hmToMin(start) || hmToMin(be) > hmToMin(end))) fail(`${BACK}#schedule`, "invalid");
      breaks.push({ weekday: wd, startTime: bs, endTime: be });
    }
  }

  await db.$transaction([
    ...days.map((d) =>
      db.workDay.upsert({
        where: { businessId_weekday: { businessId: ctx.businessId, weekday: d.weekday } },
        create: { businessId: ctx.businessId, ...d },
        update: { isWorking: d.isWorking, startTime: d.startTime, endTime: d.endTime },
      }),
    ),
    db.workBreak.deleteMany({ where: { businessId: ctx.businessId } }),
    db.workBreak.createMany({ data: breaks.map((b) => ({ businessId: ctx.businessId, ...b })) }),
  ]);
  revalidatePath("/settings");
  revalidatePath("/dashboard");
  ok(`${BACK}`);
}

export async function addDayOff(fd: FormData) {
  const ctx = await requireContext();
  const d = parseForm(dayOffSchema, fd, BACK);
  await db.dayOff.upsert({
    where: { businessId_date: { businessId: ctx.businessId, date: ymdToDate(d.date) } },
    create: { businessId: ctx.businessId, date: ymdToDate(d.date), reason: d.reason },
    update: { reason: d.reason ?? null },
  });
  revalidatePath("/settings");
  ok(BACK);
}

export async function deleteDayOff(fd: FormData) {
  const ctx = await requireContext();
  await db.dayOff.deleteMany({ where: { id: String(fd.get("id") ?? ""), businessId: ctx.businessId } });
  revalidatePath("/settings");
  ok(BACK);
}

export async function changePassword(fd: FormData) {
  const ctx = await requireContext();
  const d = parseForm(changePasswordSchema, fd, BACK);
  if (!(await bcrypt.compare(d.current, ctx.user.passwordHash))) fail(BACK, "wrongPassword");
  await db.user.update({ where: { id: ctx.user.id }, data: { passwordHash: await bcrypt.hash(d.password, 12) } });
  ok(BACK);
}

/** Удаление аккаунта и всех данных (каскадно: бизнес, клиенты, записи, платежи, расходы, подписка) */
export async function deleteAccount(fd: FormData) {
  const ctx = await requireContext();
  const d = parseForm(deleteAccountSchema, fd, BACK);
  if (!d.confirm) fail(BACK, "confirmRequired");
  if (!(await bcrypt.compare(d.password, ctx.user.passwordHash))) fail(BACK, "wrongPassword");
  await db.user.delete({ where: { id: ctx.user.id } });
  await signOut({ redirectTo: "/login" });
  redirect("/login");
}
