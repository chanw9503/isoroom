import type { AdminBooking } from '@shared/schemas/admin';
import { addDays, type KstDate } from '@shared/time/kst';

import { OPEN_HOURS } from '@client/shared/lib/booking-window';

// 사장님 주 보기(방 × 7일)의 표시용 계산 (ADR 33)

const DAYS_PER_WEEK = 7;
/** 띠에 넣지 않는 상태: 그 시간은 비어 있다 */
const HIDDEN_STATUSES: ReadonlySet<AdminBooking['status']> = new Set(['cancelled', 'expired']);

/** 띠 한 칸(1시간): 확정, 입금 대기, 빈 칸 */
export type WeekHour = 'busy' | 'held' | 'free';

/** 주 보기 칸 하나 (방 하나 × 하루) */
export type WeekCell = { strip: WeekHour[]; count: number; hours: number; pending: number };

/** 시작일부터 이어진 7일 */
export function weekDates(start: KstDate): KstDate[] {
  return Array.from({ length: DAYS_PER_WEEK }, (_, i) => addDays(start, i));
}

/** 그 방 그날의 영업시간 띠와 건수·시간·입금 대기 수 */
export function weekCell(
  bookings: readonly AdminBooking[],
  roomId: string,
  date: KstDate,
): WeekCell {
  const mine = bookings.filter(
    (b) => b.roomId === roomId && b.date === date && !HIDDEN_STATUSES.has(b.status),
  );
  const strip = OPEN_HOURS.map((hour): WeekHour => {
    const booking = mine.find((b) => b.startHour <= hour && hour < b.endHour);
    if (!booking) return 'free';
    return booking.status === 'pending_payment' ? 'held' : 'busy';
  });
  return {
    strip,
    count: mine.length,
    hours: mine.reduce((sum, b) => sum + (b.endHour - b.startHour), 0),
    pending: mine.filter((b) => b.status === 'pending_payment').length,
  };
}

type CellOptions = {
  /** 문의를 승인해서만 받는 방(아트홀). 예약이 없으면 `문의로 받음` */
  isInquiry?: boolean;
};

/**
 * 칸 글자 두 부분: `2건 · 4시간`과 `대기 1` (좁으면 두 줄로 쓴다).
 * 예약이 없으면 `비어 있음`, 문의로 받는 방이면 `문의로 받음`
 */
export function weekCellParts(
  { count, hours, pending }: WeekCell,
  { isInquiry = false }: CellOptions = {},
): { main: string; held: string | null } {
  if (count === 0) return { main: isInquiry ? '문의로 받음' : '비어 있음', held: null };
  return { main: `${count}건 · ${hours}시간`, held: pending > 0 ? `대기 ${pending}` : null };
}

/** `2건 · 4시간 · 대기 1`, 예약이 없으면 `비어 있음` */
export function weekCellLabel(cell: WeekCell, options: CellOptions = {}): string {
  const { main, held } = weekCellParts(cell, options);
  return held ? `${main} · ${held}` : main;
}

/** 폰 주 보기 한 줄: 그날 모든 방의 건수·시간·입금 대기, 방 순서대로 방별 건수 */
export type WeekDaySummary = {
  count: number;
  hours: number;
  pending: number;
  byRoom: { name: string; count: number }[];
};

export function weekDaySummary(
  bookings: readonly AdminBooking[],
  rooms: readonly { id: string; name: string }[],
  date: KstDate,
): WeekDaySummary {
  // 방마다 PC 주 보기 칸과 같은 계산(weekCell)을 쓰고 더한다 (두 보기의 숫자가 어긋나지 않게)
  const cells = rooms.map((room) => ({ name: room.name, cell: weekCell(bookings, room.id, date) }));
  return {
    count: cells.reduce((sum, { cell }) => sum + cell.count, 0),
    hours: cells.reduce((sum, { cell }) => sum + cell.hours, 0),
    pending: cells.reduce((sum, { cell }) => sum + cell.pending, 0),
    byRoom: cells
      .filter(({ cell }) => cell.count > 0)
      .map(({ name, cell }) => ({ name, count: cell.count })),
  };
}
