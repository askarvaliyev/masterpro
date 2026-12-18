-- Ограничения, которые Prisma не умеет описывать в schema.prisma.
-- Скрипт ИДЕМПОТЕНТЕН: его можно запускать после каждой миграции (npm run db:constraints / npm run db:deploy).

CREATE EXTENSION IF NOT EXISTS btree_gist;

-- 1. Запрет двойного бронирования: активные записи одного бизнеса (один мастер) не пересекаются по времени
ALTER TABLE "Appointment" DROP CONSTRAINT IF EXISTS appointment_no_overlap;
ALTER TABLE "Appointment"
  ADD CONSTRAINT appointment_no_overlap
  EXCLUDE USING gist (
    "businessId" WITH =,
    tstzrange("startAt", "endAt", '[)') WITH &&
  )
  WHERE ("status" IN ('PENDING', 'CONFIRMED', 'COMPLETED'));

-- 2. Целостность значений
ALTER TABLE "Appointment" DROP CONSTRAINT IF EXISTS appointment_time_valid;
ALTER TABLE "Appointment" ADD CONSTRAINT appointment_time_valid CHECK ("endAt" > "startAt");

ALTER TABLE "Appointment" DROP CONSTRAINT IF EXISTS appointment_money_valid;
ALTER TABLE "Appointment" ADD CONSTRAINT appointment_money_valid CHECK (
  "price" >= 0 AND "materialCost" >= 0 AND "discount" >= 0
  AND "discount" <= "price" AND "prepayment" >= 0
);

ALTER TABLE "Service" DROP CONSTRAINT IF EXISTS service_values_valid;
ALTER TABLE "Service" ADD CONSTRAINT service_values_valid CHECK ("price" >= 0 AND "materialCost" >= 0 AND "duration" > 0);

ALTER TABLE "Expense" DROP CONSTRAINT IF EXISTS expense_amount_valid;
ALTER TABLE "Expense" ADD CONSTRAINT expense_amount_valid CHECK ("amount" > 0);

-- Платёж: положительный, кроме возврата (он отрицательный)
ALTER TABLE "Payment" DROP CONSTRAINT IF EXISTS payment_amount_valid;
ALTER TABLE "Payment" ADD CONSTRAINT payment_amount_valid CHECK (
  ("paymentType" = 'REFUND' AND "amount" < 0) OR ("paymentType" <> 'REFUND' AND "amount" > 0)
);

ALTER TABLE "WorkDay" DROP CONSTRAINT IF EXISTS workday_weekday_valid;
ALTER TABLE "WorkDay" ADD CONSTRAINT workday_weekday_valid CHECK ("weekday" BETWEEN 1 AND 7);

ALTER TABLE "WorkBreak" DROP CONSTRAINT IF EXISTS workbreak_weekday_valid;
ALTER TABLE "WorkBreak" ADD CONSTRAINT workbreak_weekday_valid CHECK ("weekday" BETWEEN 1 AND 7);
