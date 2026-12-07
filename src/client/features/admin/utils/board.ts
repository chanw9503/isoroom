import { POLICY } from '@shared/constants/policy-defaults';
import type { AdminBooking } from '@shared/schemas/admin';
import type { RoomSummary } from '@shared/schemas/room';
import {
  kstTimeOf,
  minutes,
  slotStartAt,
  todayOf,
  type Clock,
  type KstDate,
} from '@shared/time/kst';

import { OPEN_HOURS } from '@client/lib/booking-window';
import { remainingLabel } from '@client/lib/kst-format';

import { hourRangeLabel } from './quick';

// 사장님 예약판(방 × 시간)의 표시용 계산이다. 저장할 수 있는지는 서버가 다시 판정한다 (절대 규칙 3).

/** 판에 그리는 방 정보 */
export type BoardRoom = Pick<RoomSummary, 'id' | 'name' | 'bookingMode' | 'hourlyRate'>;

/**
 * 칸 하나의 상태
 * - free: 빈 칸 (넣을 수 있음)
 * - past: 끝난 칸
 * - taken: 예약이 잡은 칸
 * - cleanup: 아트홀 예약 뒤 정리 1시간
 * - inquiry: 아트홀의 빈 칸 (문의를 승인해서만 받음)
 */
export type BoardCell =
  | { hour: number; state: 'free' | 'inquiry' }
  /** 끝난 칸. 예약이 있었으면 그 예약도 가진다 (키보드로 상세를 열 수 있게) */
  | { hour: number; state: 'past'; booking?: AdminBooking | undefined }
  | { hour: number; state: 'taken' | 'cleanup'; booking: AdminBooking };

/** 예약 막대: 시작 시각부터 몇 시간 */
export type BoardBar = { booking: AdminBooking; startHour: number; hours: number };

export type BoardRow = { room: BoardRoom; cells: BoardCell[]; bars: BoardBar[] };

/** 고른 범위: 같은 방, from 시 칸부터 to 시 앞까지 (to는 끝 시각) */
export type BoardRange = { roomId: string; from: number; to: number };

/** 판의 칸 위치 (줄 = 방 순서, 열 = 10시부터 몇 번째 칸) */
export type BoardPosition = { row: number; col: number };

const FIRST_HOUR = POLICY.openHour;
const CLOSE_HOUR = POLICY.closeHour;
/** 판의 칸 수 (10~21시, 12칸) */
export const BOARD_HOURS = CLOSE_HOUR - FIRST_HOUR;
/** 아트홀 예약 뒤 비워 두는 정리 시간 (서버의 occupiedHours와 같다) */
const CLEANUP_HOURS = 1;

/**
 * 칸을 잡고 있는 상태. 취소·기한 지남은 빈 칸으로 그린다.
 * 기한이 지났지만 5분 정리 작업이 아직 돌지 않은 입금 대기도 칸을 잡는다 (서버도 그때까지 칸을 막는다).
 * 그래서 요약의 입금 대기 수(livePending, 기한 전만)와 판의 막대 수가 잠깐 다를 수 있다.
 */
const HOLDS_SLOT: ReadonlySet<AdminBooking['status']> = new Set(['pending_payment', 'confirmed']);

/** 칸이 끝났는지. 지금 시각이 든 칸은 아직 넣을 수 있다 (현장 손님, 빠른 입력과 같다) */
function hasEnded(clock: Clock, date: KstDate, hour: number): boolean {
  return clock.now() >= slotStartAt(date, hour) + minutes(60);
}

function isInquiryRoom(room: BoardRoom): boolean {
  return room.bookingMode === 'inquiry';
}

function cellOf(
  room: BoardRoom,
  holders: readonly AdminBooking[],
  date: KstDate,
  hour: number,
  clock: Clock,
): BoardCell {
  const booking = holders.find((b) => hour >= b.startHour && hour < b.endHour);
  if (hasEnded(clock, date, hour)) return { hour, state: 'past', booking };
  if (booking) return { hour, state: 'taken', booking };
  if (isInquiryRoom(room)) {
    const before = holders.find((b) => hour >= b.endHour && hour < b.endHour + CLEANUP_HOURS);
    return before ? { hour, state: 'cleanup', booking: before } : { hour, state: 'inquiry' };
  }
  return { hour, state: 'free' };
}

/** 방마다 한 줄: 10~21시 칸과 예약 막대 (막대는 시작 시각순) */
export function boardRows(
  rooms: readonly BoardRoom[],
  bookings: readonly AdminBooking[],
  date: KstDate,
  clock: Clock,
): BoardRow[] {
  return rooms.map((room) => {
    const holders = bookings
      .filter((b) => b.roomId === room.id && b.date === date && HOLDS_SLOT.has(b.status))
      .toSorted((a, b) => a.startHour - b.startHour);
    return {
      room,
      cells: OPEN_HOURS.map((hour) => cellOf(room, holders, date, hour, clock)),
      bars: holders.map((booking) => ({
        booking,
        startHour: booking.startHour,
        hours: booking.endHour - booking.startHour,
      })),
    };
  });
}

/** 고른 범위에 빈 칸이 아닌 칸(찬 칸, 끝난 칸, 정리 칸)이 있으면 겹침 */
export function rangeClashes(row: BoardRow, range: BoardRange): boolean {
  return row.cells.some((c) => c.hour >= range.from && c.hour < range.to && c.state !== 'free');
}

/** 지금 선의 위치 (판 시간 폭에 대한 비율 0~1). 오늘이 아니거나 문 연 시간 밖이면 null */
export function nowLinePercent(date: KstDate, clock: Clock): number | null {
  if (date !== todayOf(clock)) return null;
  const sinceOpen = clock.now() - slotStartAt(date, FIRST_HOUR);
  const ratio = sinceOpen / minutes(BOARD_HOURS * 60);
  return ratio >= 0 && ratio <= 1 ? ratio : null;
}

/** 지금 시각 칸이 비어 있는 연습실 수 (아트홀은 문의로만 받으므로 세지 않는다) */
export function freeRoomsNow(rows: readonly BoardRow[], clock: Clock): number {
  const hour = kstTimeOf(clock.now()).hour;
  return rows.filter((row) => row.cells.some((c) => c.hour === hour && c.state === 'free')).length;
}

const MOVES: Record<string, (p: BoardPosition, size: BoardSize) => BoardPosition> = {
  ArrowLeft: (p) => ({ ...p, col: p.col - 1 }),
  ArrowRight: (p) => ({ ...p, col: p.col + 1 }),
  ArrowUp: (p) => ({ ...p, row: p.row - 1 }),
  ArrowDown: (p) => ({ ...p, row: p.row + 1 }),
  Home: (p) => ({ ...p, col: 0 }),
  End: (p, size) => ({ ...p, col: size.hours - 1 }),
};

type BoardSize = { rows: number; hours: number };

function clamp(value: number, max: number): number {
  return Math.min(Math.max(value, 0), max);
}

/** 키보드 이동: 화살표는 한 칸, Home·End는 줄의 처음·끝. 판 끝에서 멈춘다. 다른 키는 null */
export function moveBoardFocus(
  position: BoardPosition,
  key: string,
  size: BoardSize,
): BoardPosition | null {
  const move = MOVES[key];
  if (!move) return null;
  const next = move(position, size);
  return { row: clamp(next.row, size.rows - 1), col: clamp(next.col, size.hours - 1) };
}

/** 막대·칸이 함께 쓰는 예약 글자: 이름, 시간 범위, 입금 대기면 남은 시간 */
export function bookingText(
  booking: AdminBooking,
  clock: Clock,
): { name: string; range: string; left: string | null } {
  return {
    name: booking.customerName ?? '이름 없음',
    range: hourRangeLabel(booking.startHour, booking.endHour),
    left:
      booking.status === 'pending_payment' && booking.depositDeadlineAt !== null
        ? remainingLabel(clock, booking.depositDeadlineAt)
        : null,
  };
}
