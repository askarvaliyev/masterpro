// Ручная активация подписки (пока нет платёжной интеграции Kaspi):
//   npm run sub:set -- user@example.com PRO 30
import { PrismaClient } from "@prisma/client";

const [email, plan, daysRaw] = process.argv.slice(2);
if (!email || !["START", "PRO"].includes(plan) || !Number(daysRaw)) {
  console.error("Использование: npm run sub:set -- <email> <START|PRO> <дней>");
  process.exit(1);
}

const db = new PrismaClient();
const user = await db.user.findUnique({ where: { email: email.toLowerCase() }, include: { businesses: true } });
const business = user?.businesses[0];
if (!business) {
  console.error("Пользователь не найден");
  process.exit(1);
}
const start = new Date();
const end = new Date(start.getTime() + Number(daysRaw) * 86400000);
await db.subscription.upsert({
  where: { businessId: business.id },
  create: { businessId: business.id, plan: plan as "START" | "PRO", status: "ACTIVE", startDate: start, endDate: end },
  update: { plan: plan as "START" | "PRO", status: "ACTIVE", startDate: start, endDate: end, trialEndsAt: null },
});
console.log(`Подписка ${plan} до ${end.toISOString()}`);
await db.$disconnect();
