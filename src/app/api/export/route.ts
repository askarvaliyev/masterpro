import { auth } from "@/auth";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

/** Экспорт всех данных мастера в JSON (только своих; бизнес определяется по сессии) */
export async function GET() {
  const session = await auth();
  const uid = session?.user?.id;
  if (!uid) return new Response("Unauthorized", { status: 401 });

  const business = await db.business.findFirst({ where: { ownerId: uid }, orderBy: { createdAt: "asc" } });
  if (!business) return new Response("Not found", { status: 404 });
  const businessId = business.id;

  const [user, clients, services, appointments, payments, expenses, workDays, workBreaks, daysOff, subscription] = await Promise.all([
    db.user.findUnique({ where: { id: uid }, select: { id: true, email: true, name: true, phone: true, language: true, timezone: true, createdAt: true } }),
    db.client.findMany({ where: { businessId } }),
    db.service.findMany({ where: { businessId } }),
    db.appointment.findMany({ where: { businessId } }),
    db.payment.findMany({ where: { businessId } }),
    db.expense.findMany({ where: { businessId } }),
    db.workDay.findMany({ where: { businessId } }),
    db.workBreak.findMany({ where: { businessId } }),
    db.dayOff.findMany({ where: { businessId } }),
    db.subscription.findUnique({ where: { businessId } }),
  ]);

  const body = JSON.stringify(
    { exportedAt: new Date().toISOString(), user, business, clients, services, appointments, payments, expenses, workDays, workBreaks, daysOff, subscription },
    null,
    2,
  );
  return new Response(body, {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="master-pro-export-${new Date().toISOString().slice(0, 10)}.json"`,
      "Cache-Control": "no-store",
    },
  });
}
