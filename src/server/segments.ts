import { db } from "@/lib/db";
import { classify } from "@/lib/segments";
import type { Ctx } from "./session";

/** Все клиенты бизнеса с числом завершённых визитов и сегментными признаками */
export async function loadClientsWithFlags(ctx: Pick<Ctx, "businessId" | "inactiveDays" | "tz">) {
  const [clients, counts] = await Promise.all([
    db.client.findMany({ where: { businessId: ctx.businessId }, orderBy: { name: "asc" } }),
    db.appointment.groupBy({ by: ["clientId"], where: { businessId: ctx.businessId, status: "COMPLETED" }, _count: { _all: true } }),
  ]);
  const cnt = new Map(counts.map((c) => [c.clientId, c._count._all]));
  const now = new Date();
  return clients.map((c) => {
    const completedVisits = cnt.get(c.id) ?? 0;
    return {
      ...c,
      completedVisits,
      flags: classify(
        { createdAt: c.createdAt, lastVisitAt: c.lastVisitAt, birthday: c.birthday, completedVisits },
        now,
        ctx.inactiveDays,
        ctx.tz,
      ),
    };
  });
}

export const hasActiveConsent = (c: { consentAt: Date | null; consentRevokedAt: Date | null }) =>
  !!c.consentAt && !c.consentRevokedAt;
