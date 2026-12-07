import { useQuery } from '@tanstack/react-query';

import type { KstDate } from '@shared/time/kst';

import { availabilityQueries } from '@client/api/queries/availability-queries';
import { useClock } from '@client/shared/hooks/use-clock';
import { roomHourCells } from '@client/shared/lib/room-day';

import { hourNotice, type HourNotice } from '../utils/hour-notice';

/**
 * 고른 시간이 찬 방의 안내 (예약됨 시작~끝, 다음 빈 시간). 비었거나 아직 모르면 null.
 * 빈 시간표는 방 보기·시간 고르기가 이미 받는 것을 같이 쓴다.
 */
export function useHourNotice(
  roomId: string,
  date: KstDate,
  hour: number | null,
): HourNotice | null {
  const clock = useClock();
  const day = useQuery(availabilityQueries.byDate(date));
  if (hour === null || !day.data) return null;
  return hourNotice(roomHourCells(day.data, roomId, date, clock), hour);
}
