"use server";

import { createHash, randomBytes } from "node:crypto";
import bcrypt from "bcryptjs";
import { AuthError } from "next-auth";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { signIn, signOut } from "@/auth";
import { db } from "@/lib/db";
import { getAuthLocale, makeT } from "@/i18n";
import { TRIAL_DAYS } from "@/lib/plans";
import { forgotSchema, loginSchema, registerSchema, resetSchema } from "@/lib/validation";
import { fail, parseForm, prismaCode } from "./flow";
import { sendMail } from "./mailer";

export async function setLanguage(fd: FormData) {
  const lang = fd.get("lang") === "kk" ? "kk" : "ru";
  (await cookies()).set("lang", lang, { path: "/", maxAge: 60 * 60 * 24 * 365, sameSite: "lax" });
}

export async function login(fd: FormData) {
  const p = loginSchema.safeParse(Object.fromEntries(fd));
  if (!p.success) fail("/login", "credentials");
  try {
    await signIn("credentials", { email: p.data.email, password: p.data.password, redirectTo: "/dashboard" });
  } catch (e) {
    if (e instanceof AuthError) fail("/login", "credentials");
    throw e;
  }
}

export async function logout() {
  await signOut({ redirectTo: "/login" });
}

export async function register(fd: FormData) {
  const d = parseForm(registerSchema, fd, "/register");
  const locale = await getAuthLocale();
  const email = d.email.toLowerCase();

  if (await db.user.findUnique({ where: { email }, select: { id: true } })) fail("/register", "emailTaken");

  const passwordHash = await bcrypt.hash(d.password, 12);
  const now = new Date();
  const trialEnd = new Date(now.getTime() + TRIAL_DAYS * 86400000);

  let code: string | null = null;
  try {
    await db.user.create({
      data: {
        email,
        passwordHash,
        name: d.name,
        language: locale === "kk" ? "KK" : "RU",
        timezone: "Asia/Almaty",
        businesses: {
          create: {
            name: d.studio,
            city: d.city,
            currency: "KZT",
            // Пн–Сб 10:00–19:00, воскресенье — выходной (меняется в настройках)
            workDays: {
              create: [1, 2, 3, 4, 5, 6, 7].map((weekday) => ({ weekday, isWorking: weekday <= 6, startTime: "10:00", endTime: "19:00" })),
            },
            // Пробный период: возможности PRO на TRIAL_DAYS дней
            subscription: { create: { plan: "PRO", status: "TRIAL", startDate: now, endDate: trialEnd, trialEndsAt: trialEnd } },
          },
        },
      },
    });
  } catch (e) {
    if (prismaCode(e) === "P2002") code = "emailTaken";
    else throw e;
  }
  if (code) fail("/register", code);

  try {
    await signIn("credentials", { email, password: d.password, redirectTo: "/dashboard" });
  } catch (e) {
    if (e instanceof AuthError) fail("/login", "credentials");
    throw e;
  }
}

const hashToken = (t: string) => createHash("sha256").update(t).digest("hex");

export async function requestPasswordReset(fd: FormData) {
  const p = forgotSchema.safeParse(Object.fromEntries(fd));
  if (!p.success) fail("/forgot-password", "invalid");

  const user = await db.user.findUnique({ where: { email: p.data.email.toLowerCase() } });
  if (user) {
    const token = randomBytes(32).toString("hex");
    await db.passwordResetToken.create({
      data: { userId: user.id, tokenHash: hashToken(token), expiresAt: new Date(Date.now() + 60 * 60 * 1000) },
    });
    const t = makeT(user.language === "KK" ? "kk" : "ru");
    const base = process.env.AUTH_URL ?? "http://localhost:3000";
    await sendMail({
      to: user.email,
      subject: t("auth.resetMailSubject"),
      text: `${t("auth.resetMailBody")}\n\n${base}/reset-password?token=${token}`,
    });
  }
  // Одинаковый ответ в любом случае — нельзя выяснить, зарегистрирован ли email
  redirect("/forgot-password?sent=1");
}

export async function resetPassword(fd: FormData) {
  const token = String(fd.get("token") ?? "");
  const back = `/reset-password?token=${encodeURIComponent(token)}`;
  const p = parseForm(resetSchema, fd, back);

  const row = await db.passwordResetToken.findUnique({ where: { tokenHash: hashToken(p.token) } });
  if (!row) fail(back, "tokenInvalid");

  const passwordHash = await bcrypt.hash(p.password, 12);
  const done = await db.$transaction(async (tx) => {
    // Условное обновление атомарно: из параллельных запросов с одним токеном успех только у одного
    const claimed = await tx.passwordResetToken.updateMany({
      where: { id: row.id, usedAt: null, expiresAt: { gt: new Date() } },
      data: { usedAt: new Date() },
    });
    if (claimed.count !== 1) return false;
    await tx.user.update({ where: { id: row.userId }, data: { passwordHash } });
    return true;
  });
  if (!done) fail(back, "tokenInvalid");
  redirect("/login?reset=1");
}
