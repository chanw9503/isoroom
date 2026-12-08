import type { BookingStatus } from '@shared/constants/booking-status';
import { slotStartAt, type KstDate, type UtcMs } from '@shared/time/kst';

type Splittable = { date: KstDate; startHour: number; endHour: number; status: BookingStatus };

const ENDED_STATUSES: readonly BookingStatus[] = ['cancelled', 'expired'];

/** 취소·만료된 예약 (목록에서 흐리게) */
export function isEndedStatus(status: BookingStatus | undefined): boolean {
  return status !== undefined && ENDED_STATUSES.includes(status);
}

/**
 * 내 예약 목록 나누기 (표시용, 시안 E). 아직 끝나지 않은 예약은 가까운 것부터,
 * 끝났거나 취소·만료된 예약은 받은 순서(늦은 날짜부터) 그대로.
 */
export function splitBookings<T extends Splittable>(
  bookings: readonly T[],
  now: UtcMs,
): { upcoming: T[]; past: T[] } {
  const upcoming: T[] = [];
  const past: T[] = [];
  for (const booking of bookings) {
    const isOver = slotStartAt(booking.date, booking.endHour) <= now;
    (isOver || isEndedStatus(booking.status) ? past : upcoming).push(booking);
  }
  upcoming.sort((a, b) => slotStartAt(a.date, a.startHour) - slotStartAt(b.date, b.startHour));
  return { upcoming, past };
}
