export type Plan = "START" | "PRO";

export const START_CLIENT_LIMIT = 50;
export const TRIAL_DAYS = 14;

// Предварительная ценовая модель (₸)
export const PLAN_PRICE_MONTHLY: Record<Plan, number> = { START: 1990, PRO: 2990 };
// Годовая подписка: 10 месяцев по цене 12 (скидка ~17%) — значение предварительное
export const YEARLY_MONTHS_CHARGED = 10;

export interface SubscriptionLike {
  plan: Plan;
  status: "TRIAL" | "ACTIVE" | "EXPIRED" | "CANCELLED";
  endDate: Date;
}

/** Фактически действующий тариф: триал даёт возможности PRO, просроченная подписка = START */
export function effectivePlan(sub: SubscriptionLike | null, now: Date = new Date()): Plan {
  if (!sub) return "START";
  const live = (sub.status === "TRIAL" || sub.status === "ACTIVE") && sub.endDate.getTime() > now.getTime();
  if (!live) return "START";
  return sub.status === "TRIAL" ? "PRO" : sub.plan;
}

export function canAddClient(plan: Plan, currentCount: number): boolean {
  return plan === "PRO" || currentCount < START_CLIENT_LIMIT;
}
