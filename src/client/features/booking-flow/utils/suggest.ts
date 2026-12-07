import type { Availability } from '@shared/schemas/availability';

import type { HourRange } from '../types';

// SLOT_TAKEN 뒤에 보여 줄 대안. 화면 표시용이고, 다시 신청하면 서버가 판정한다.

const MAX_NEARBY = 3;

/**
 * 같은 방 같은 날, 고른 시간과 길이가 같은 빈 범위를 시작 시각이 가까운 순서로 고른다 (같으면 이른 것 먼저).
 * @param open 누를 수 있는 시간칸
 */
export function nearbyRanges(
  open: ReadonlySet<number>,
  range: HourRange,
  max = MAX_NEARBY,
): HourRange[] {
  const length = range.to - range.from;
  const isAllOpen = (from: number) =>
    Array.from({ length }, (_, i) => from + i).every((hour) => open.has(hour));
  return [...open]
    .filter((from) => from !== range.from && isAllOpen(from))
    .sort((a, b) => Math.abs(a - range.from) - Math.abs(b - range.from) || a - b)
    .slice(0, max)
    .map((from) => ({ from, to: from + length }));
}

/** 같은 시간이 모두 비어 있는 다른 연습실 (문의로 받는 방은 뺀다) */
export function freeRoomsAt<Room extends { id: string; bookingMode: 'instant' | 'inquiry' }>(
  day: Availability,
  rooms: readonly Room[],
  range: HourRange,
  excludeRoomId: string,
): Room[] {
  const hoursOf = new Map(day.rooms.map((room) => [room.roomId, room.hours]));
  return rooms.filter((room) => {
    if (room.id === excludeRoomId || room.bookingMode !== 'instant') return false;
    const hours = hoursOf.get(room.id) ?? [];
    for (let hour = range.from; hour < range.to; hour++) {
      if (hours.find((h) => h.hour === hour)?.state !== 'free') return false;
    }
    return true;
  });
}
