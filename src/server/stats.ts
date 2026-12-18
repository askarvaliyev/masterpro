import { db } from "@/lib/db";
import { averageCheck, sum } from "@/lib/analytics";
import { marginPercent, netPrice } from "@/lib/money";
import { ymdToDate, type PeriodRange } from "@/lib/tz";
import type { Ctx } from "./session";

export async function revenueBetween(businessId: string, start: Date, end: Date): Promise<number> {
  const r = await db.payment.aggregate({
    where: { businessId, paymentDate: { gte: start, lt: end } },
    _sum: { amount: true },
  });
  return r._sum.amount ?? 0;
}

/**
 * Финансовая сводка за период.
 * Выручка = сумма фактических платежей (Payment) за период, возвраты — отрицательные платежи.
 * Предоплата и доплата — отдельные платежи, поэтому двойного учёта нет.
 * Отменённые и незавершённые записи сами по себе дохода не создают — только реально внесённые деньги.
 */
export async function financeSummary(ctx: Pick<Ctx, "businessId">, range: PeriodRange) {
  const { businessId } = ctx;
  const [payments, expenses, completed] = await Promise.all([
    db.payment.findMany({
      where: { businessId, paymentDate: { gte: range.start, lt: range.end } },
      orderBy: { paymentDate: "desc" },
      include: { appointment: { select: { id: true, service: { select: { id: true, name: true } }, client: { select: { name: true } } } } },
    }),
    db.expense.findMany({
      where: { businessId, date: { gte: ymdToDate(range.startYmd), lt: ymdToDate(range.endYmd) } },
      orderBy: [{ date: "desc" }, { createdAt: "desc" }],
    }),
    db.appointment.findMany({
      where: { businessId, status: "COMPLETED", startAt: { gte: range.start, lt: range.end } },
      select: { price: true, discount: true },
    }),
  ]);

  const revenue = sum(payments.map((p) => p.amount));
  const expensesTotal = sum(expenses.map((e) => e.amount));
  const profit = revenue - expensesTotal;
  const appointmentRevenue = sum(payments.filter((p) => p.appointmentId).map((p) => p.amount));
  const paidVisits = completed.filter((a) => netPrice(a.price, a.discount) > 0).length;

  const byService = new Map<string, number>();
  for (const p of payments) {
    const name = p.appointment?.service.name;
    if (name) byService.set(name, (byService.get(name) ?? 0) + p.amount);
  }

  return {
    payments,
    expenses,
    revenue,
    expensesTotal,
    profit,
    margin: marginPercent(profit, revenue),
    avgCheck: averageCheck(appointmentRevenue, paidVisits),
    paidVisits,
    byService: [...byService.entries()].map(([label, value]) => ({ label, value })).sort((a, b) => b.value - a.value),
  };
}
