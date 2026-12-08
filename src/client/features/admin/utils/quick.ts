import type { AdminBooking } from '@shared/schemas/admin';
import type { RoomSummary } from '@shared/schemas/room';
import { addDays, todayOf, type Clock, type KstDate } from '@shared/time/kst';

import type { HourRange } from '@client/shared/lib/hour-range';
import { hourLabel } from '@client/shared/lib/kst-format';

import type { BoardCell } from './board';
import { ADMIN_STATUS_LABEL, SOURCE_LABEL } from './format';

// 빠른 입력 화면의 표시용 계산이다. 저장할 수 있는지는 서버가 다시 판정한다 (절대 규칙 3).

/** 빠른 입력으로 넣을 수 있는 날짜: 오늘부터 60일째까지 (네이버 예약은 손님 화면 14일보다 멀 수 있다) */
export const QUICK_WINDOW_DAYS = 60;

/** 시간칸 하나 (아트홀 문의 승인 칸이 같은 모양을 쓴다) */
export type QuickCell =
  | { hour: number; state: 'free' }
  | { hour: number; state: 'past' }
  | { hour: number; state: 'taken'; booking: AdminBooking };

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

/** 예약 넣기 시간칸: 판의 한 줄 칸에 고른 범위를 표시한다 (아트홀 승인 칸과 같은 모양, 정리 칸은 없다) */
export function pickedHourCells(
  cells: readonly BoardCell[],
  range: HourRange,
): (QuickCell & { role: 'selected' | null; overlap: boolean })[] {
  return cells.map((cell) => {
    const base: QuickCell =
      cell.state === 'taken'
        ? { hour: cell.hour, state: 'taken', booking: cell.booking }
        : cell.state === 'past'
          ? { hour: cell.hour, state: 'past' }
          : { hour: cell.hour, state: 'free' };
    const isSelected = cell.hour >= range.from && cell.hour < range.to;
    return {
      ...base,
      role: isSelected ? 'selected' : null,
      overlap: isSelected && base.state === 'taken',
    };
  });
}
