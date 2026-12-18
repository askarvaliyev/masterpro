import { z } from "zod";
import { normalizePhone } from "./phone.ts";

const ymd = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const hm = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);
const money = z.coerce.number().int().min(0).max(100_000_000);
const optText = (max = 500) =>
  z.string().trim().max(max).optional().transform((v) => (v ? v : undefined));
const optYmd = z
  .string()
  .optional()
  .transform((v) => (v ? v : undefined))
  .pipe(ymd.optional());
const checkbox = z
  .string()
  .optional()
  .transform((v) => v === "on" || v === "true");
const id = z.string().min(1).max(64);

export const EXPENSE_CATEGORIES = ["RENT", "MATERIALS", "EQUIPMENT", "ADVERTISING", "UTILITIES", "SALARY", "OTHER"] as const;
export const APPOINTMENT_STATUSES = ["PENDING", "CONFIRMED", "COMPLETED", "CANCELLED", "NO_SHOW"] as const;
export const TIMEZONES = ["Asia/Almaty", "Asia/Aqtobe", "Asia/Aqtau", "Asia/Oral", "Europe/Moscow"] as const;
export const CURRENCIES = ["KZT", "RUB", "USD", "EUR"] as const;

export const loginSchema = z.object({ email: z.string().trim().email().max(200), password: z.string().min(1).max(128) });

export const registerSchema = z.object({
  name: z.string().trim().min(2).max(80),
  studio: z.string().trim().min(2).max(100),
  city: optText(80),
  email: z.string().trim().email().max(200),
  password: z.string().min(8).max(128),
});

export const forgotSchema = z.object({ email: z.string().trim().email().max(200) });
export const resetSchema = z.object({ token: z.string().min(20).max(200), password: z.string().min(8).max(128) });
export const changePasswordSchema = z.object({ current: z.string().min(1).max(128), password: z.string().min(8).max(128) });
export const deleteAccountSchema = z.object({ password: z.string().min(1).max(128), confirm: checkbox });

export const serviceSchema = z.object({
  name: z.string().trim().min(1).max(120),
  description: optText(1000),
  category: optText(80),
  price: money,
  materialCost: money,
  duration: z.coerce.number().int().min(5).max(720),
  isActive: checkbox,
});

export const clientSchema = z.object({
  name: z.string().trim().min(1).max(120),
  phone: z
    .string()
    .trim()
    .transform(normalizePhone)
    .refine((p) => /^\+\d{10,15}$/.test(p)),
  birthday: optYmd,
  notes: optText(2000),
  preferences: optText(2000),
  consent: checkbox,
});

export const appointmentSchema = z
  .object({
    clientId: id,
    serviceId: id,
    date: ymd,
    time: hm,
    duration: z.coerce.number().int().min(5).max(720),
    price: money,
    discount: money,
    prepayment: money,
    status: z.enum(APPOINTMENT_STATUSES),
    notes: optText(1000),
  })
  .superRefine((v, ctx) => {
    if (v.discount > v.price) ctx.addIssue({ code: "custom", path: ["discount"], message: "discount>price" });
    if (v.prepayment > v.price - v.discount) ctx.addIssue({ code: "custom", path: ["prepayment"], message: "prepayment>net" });
  });

export const paymentSchema = z.object({
  appointmentId: id,
  paymentType: z.enum(["PREPAYMENT", "FINAL", "REFUND"]),
  amount: z.coerce.number().int().min(1).max(100_000_000),
  date: ymd,
  note: optText(300),
});

export const incomeSchema = z.object({
  paymentType: z.enum(["ADDITIONAL_SALE", "OTHER_INCOME"]),
  amount: z.coerce.number().int().min(1).max(100_000_000),
  date: ymd,
  note: optText(300),
});

export const expenseSchema = z.object({
  category: z.enum(EXPENSE_CATEGORIES),
  amount: z.coerce.number().int().min(1).max(100_000_000),
  date: ymd,
  description: optText(300),
});

export const profileSchema = z.object({
  name: z.string().trim().min(2).max(80),
  phone: z
    .string()
    .trim()
    .optional()
    .transform((v) => (v ? normalizePhone(v) : undefined)),
  studio: z.string().trim().min(2).max(100),
  city: optText(80),
  currency: z.enum(CURRENCIES),
  timezone: z.enum(TIMEZONES),
  language: z.enum(["RU", "KK"]),
  inactiveDays: z.coerce.number().int().min(14).max(365),
});

export const dayOffSchema = z.object({ date: ymd, reason: optText(100) });

export { hm, ymd };
