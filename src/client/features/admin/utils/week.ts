import type { AdminBooking } from '@shared/schemas/admin';
import { addDays, weekdayOf, type KstDate } from '@shared/time/kst';

const DAYS_PER_WEEK = 7;
/** 표에 넣지 않는 상태: 그 시간은 비어 있다 */
const HIDDEN_STATUSES: ReadonlySet<AdminBooking['status']> = new Set(['cancelled', 'expired']);

/** 그 날짜가 든 주의 월요일 */
export function weekStartOf(date: KstDate): KstDate {
  const daysSinceMonday = (weekdayOf(date) + 6) % DAYS_PER_WEEK;
  return addDays(date, -daysSinceMonday);
}

/** 시작일부터 이어진 7일 */
export function weekDates(start: KstDate): KstDate[] {
  return Array.from({ length: DAYS_PER_WEEK }, (_, i) => addDays(start, i));
}

/** 주간 표 칸의 열쇠 */
export function cellKey(roomId: string, date: KstDate): string {
  return `${roomId}|${date}`;
}

/** 예약을 방·날짜 칸에 시작 시각순으로 나눈다. 취소·만료는 넣지 않는다. */
export function bookingsByCell(bookings: readonly AdminBooking[]): Map<string, AdminBooking[]> {
  const cells = new Map<string, AdminBooking[]>();
  const visible = bookings
    .filter((b) => !HIDDEN_STATUSES.has(b.status))
    .toSorted((a, b) => a.startHour - b.startHour);
  for (const booking of visible) {
    const key = cellKey(booking.roomId, booking.date);
    cells.set(key, [...(cells.get(key) ?? []), booking]);
  }
  return cells;
}
