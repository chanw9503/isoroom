import type { Availability } from '@shared/schemas/availability';
import type { Clock, KstDate } from '@shared/time/kst';

import { isHourPast, OPEN_HOURS } from './booking-window';

/** 한 방의 시간칸 상태. past: 신청 마감(시작 60분 전)이 지남 */
export type HourCellState = 'free' | 'pending' | 'booked' | 'past';

export type HourCell = { hour: number; state: HourCellState };

/**
 * 하루 시간표에서 한 방의 10~21시 칸 상태. 화면 표시용이다 (판정은 서버).
 * 서버 시간표에 없는 칸은 찬 칸으로 본다 (누를 수 있게 잘못 보여주지 않으려고).
 */
export function roomHourCells(
  day: Availability,
  roomId: string,
  date: KstDate,
  clock: Clock,
): HourCell[] {
  const hours = day.rooms.find((room) => room.roomId === roomId)?.hours ?? [];
  const stateOf = new Map(hours.map((h) => [h.hour, h.state]));
  return OPEN_HOURS.map((hour) => {
    if (isHourPast(clock, { date, hour })) return { hour, state: 'past' };
    return { hour, state: stateOf.get(hour) ?? 'booked' };
  });
}

/** 누를 수 있는 시간칸 */
export function openHoursOf(cells: readonly HourCell[]): Set<number> {
  return new Set(cells.filter((c) => c.state === 'free').map((c) => c.hour));
}
