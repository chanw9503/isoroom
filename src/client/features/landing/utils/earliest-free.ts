import type { Availability } from '@shared/schemas/availability';
import type { RoomSummary } from '@shared/schemas/room';
import { addDays, todayOf, type Clock, type KstDate } from '@shared/time/kst';

import { isHourPast, LAST_HOUR } from '@client/shared/lib/booking-window';
import { roomHourCells } from '@client/shared/lib/room-day';

// 화면 표시용 계산이다. 실제로 신청할 수 있는지는 서버가 다시 판정한다 (절대 규칙 3).

export type EarliestFree = { room: RoomSummary; hour: number | null };

/** 랜딩이 보는 날짜: 오늘 신청할 수 있는 칸이 남았으면 오늘, 아니면 내일 */
export function landingDate(clock: Clock): { date: KstDate; isToday: boolean } {
  const today = todayOf(clock);
  const isTodayOver = isHourPast(clock, { date: today, hour: LAST_HOUR });
  return isTodayOver ? { date: addDays(today, 1), isToday: false } : { date: today, isToday: true };
}

/**
 * 연습실마다 그날 신청할 수 있는 가장 이른 빈 시간. 아트홀(문의 예약)은 뺀다.
 * 빈 시간이 이른 방부터, 다 찬 방(`hour: null`)은 맨 뒤.
 */
export function earliestFreeByRoom(
  rooms: RoomSummary[],
  availability: Availability,
  clock: Clock,
): EarliestFree[] {
  const rows = rooms
    .filter((room) => room.bookingMode === 'instant')
    .map((room) => {
      const cells = roomHourCells(availability, room.id, availability.date, clock);
      return { room, hour: cells.find((cell) => cell.state === 'free')?.hour ?? null };
    });
  return rows.sort((a, b) => (a.hour ?? Infinity) - (b.hour ?? Infinity));
}
