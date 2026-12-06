import { and, eq } from 'drizzle-orm';

import type { Db } from '../db/client';
import { bookings, slots } from '../db/schema';

/** 업체의 그날 시간칸과, 그 칸을 잡은 예약의 상태·입금 기한 */
export function findSlotsOfDate(db: Db, studioId: string, date: string) {
  return db
    .select({
      roomId: slots.roomId,
      hour: slots.hour,
      isCleanup: slots.isCleanup,
      status: bookings.status,
      depositDeadlineAt: bookings.depositDeadlineAt,
    })
    .from(slots)
    .innerJoin(bookings, eq(bookings.id, slots.bookingId))
    .where(and(eq(slots.studioId, studioId), eq(slots.date, date)));
}
