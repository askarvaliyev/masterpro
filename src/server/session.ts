import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { db } from "@/lib/db";
import { makeT, type Locale } from "@/i18n";
import { effectivePlan } from "@/lib/plans";

/**
 * Единственная точка получения "текущего мастера и его бизнеса".
 * Идентификатор бизнеса ВСЕГДА берётся отсюда, а не из данных формы или URL —
 * поэтому один мастер не может прочитать или изменить данные другого.
 */
export async function requireContext() {
  const session = await auth();
  const uid = session?.user?.id;
  if (!uid) redirect("/login");

  const user = await db.user.findUnique({
    where: { id: uid },
    include: { businesses: { take: 1, orderBy: { createdAt: "asc" }, include: { subscription: true } } },
  });
  const business = user?.businesses[0];
  if (!user || !business) redirect("/login");

  const locale: Locale = user.language === "KK" ? "kk" : "ru";
  const plan = effectivePlan(business.subscription);
  const settings = (business.notificationSettings ?? {}) as { inactiveDays?: number };

  return {
    user,
    business,
    businessId: business.id,
    locale,
    t: makeT(locale),
    tz: user.timezone,
    currency: business.currency,
    plan,
    inactiveDays: settings.inactiveDays ?? 60,
  };
}

export type Ctx = Awaited<ReturnType<typeof requireContext>>;
