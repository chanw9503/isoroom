import type { AdminBooking } from '@shared/schemas/admin';
import type { RoomSummary } from '@shared/schemas/room';
import { addDays, todayOf, type Clock, type KstDate } from '@shared/time/kst';

import { hasHourEnded, OPEN_HOURS } from '@client/lib/booking-window';
import { hourLabel } from '@client/lib/kst-format';

import { ADMIN_STATUS_LABEL, SOURCE_LABEL } from './format';

// 빠른 입력 화면의 표시용 계산이다. 저장할 수 있는지는 서버가 다시 판정한다 (절대 규칙 3).

/** 빠른 입력으로 넣을 수 있는 날짜: 오늘부터 60일째까지 (네이버 예약은 손님 화면 14일보다 멀 수 있다) */
export const QUICK_WINDOW_DAYS = 60;

export type QuickCell =
  | { hour: number; state: 'free' }
  | { hour: number; state: 'past' }
  | { hour: number; state: 'taken'; booking: AdminBooking };

/** 칸을 잡고 있는 상태. 기한 지난 입금 대기는 저장할 때 서버가 먼저 정리한다 */
const HOLDS_SLOT: ReadonlySet<AdminBooking['status']> = new Set(['pending_payment', 'confirmed']);

/** 한 방·한 날짜의 10~21시 칸. 찬 칸에는 그 칸을 잡은 예약을 붙인다 */
export function quickHourCells(
  bookings: readonly AdminBooking[],
  roomId: string,
  date: KstDate,
  clock: Clock,
): QuickCell[] {
  const holders = bookings.filter(
    (b) => b.roomId === roomId && b.date === date && HOLDS_SLOT.has(b.status),
  );
  return OPEN_HOURS.map((hour): QuickCell => {
    // 끝난 칸은 예약이 있었어도 "지난 시간" (손님 시간칸과 같다)
    if (hasHourEnded(clock, date, hour)) return { hour, state: 'past' };
    const booking = holders.find((b) => hour >= b.startHour && hour < b.endHour);
    return booking ? { hour, state: 'taken', booking } : { hour, state: 'free' };
  });
}

/** 누를 수 있는 칸 */
export function quickOpenHours(cells: readonly QuickCell[]): Set<number> {
  return new Set(cells.filter((c) => c.state === 'free').map((c) => c.hour));
}

/** 빠른 입력에 보일 방: 연습실만. 아트홀은 사장님이 금액을 정하는 문의 승인으로 받는다 */
export function quickRooms<T extends Pick<RoomSummary, 'bookingMode'>>(rooms: readonly T[]): T[] {
  return rooms.filter((room) => room.bookingMode === 'instant');
}

/** 고를 수 있는 첫날과 마지막 날 (둘 다 포함) */
export function quickDateRange(clock: Clock): { first: KstDate; last: KstDate } {
  const first = todayOf(clock);
  return { first, last: addDays(first, QUICK_WINDOW_DAYS - 1) };
}

/** `19:00~21:00` */
export function hourRangeLabel(from: number, to: number): string {
  return `${hourLabel(from)}~${hourLabel(to)}`;
}

/** 찬 칸을 눌렀을 때: `13:00~15:00 이미 있음 · 전화 · 이름 없음 · 확정` */
export function takenLabel(booking: AdminBooking): string {
  return [
    `${hourRangeLabel(booking.startHour, booking.endHour)} 이미 있음`,
    SOURCE_LABEL[booking.source],
    booking.customerName ?? '이름 없음',
    ADMIN_STATUS_LABEL[booking.status],
  ].join(' · ');
}

/** 빠른 입력으로 넣을 수 있는 날짜인지 (오늘부터 QUICK_WINDOW_DAYS일) */
export function isQuickDate(date: KstDate, clock: Clock): boolean {
  const { first, last } = quickDateRange(clock);
  return date >= first && date <= last;
}
