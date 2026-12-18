export const ACTIVE_STATUSES = ["PENDING", "CONFIRMED", "COMPLETED"] as const;

export function isActiveStatus(status: string): boolean {
  return (ACTIVE_STATUSES as readonly string[]).includes(status);
}

/** Полуоткрытые интервалы [start, end): запись, заканчивающаяся в 11:00, не конфликтует с записью с 11:00 */
export function overlaps(aStart: Date, aEnd: Date, bStart: Date, bEnd: Date): boolean {
  return aStart.getTime() < bEnd.getTime() && bStart.getTime() < aEnd.getTime();
}

export interface Slot {
  id: string;
  startAt: Date;
  endAt: Date;
  status: string;
}

export function findConflict(existing: Slot[], start: Date, end: Date, ignoreId?: string): Slot | undefined {
  return existing.find(
    (s) => s.id !== ignoreId && isActiveStatus(s.status) && overlaps(s.startAt, s.endAt, start, end),
  );
}

/** Ошибка ограничения БД appointment_no_overlap (код PostgreSQL 23P01) */
export function isOverlapDbError(e: unknown): boolean {
  const err = e as { message?: string; code?: string; meta?: { code?: string } } | null;
  const msg = String(err?.message ?? "");
  return msg.includes("appointment_no_overlap") || err?.meta?.code === "23P01" || msg.includes("23P01");
}
