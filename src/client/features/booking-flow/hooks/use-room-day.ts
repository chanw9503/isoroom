import { keepPreviousData, useQuery } from '@tanstack/react-query';

import type { KstDate } from '@shared/time/kst';

import { availabilityQueries } from '@client/api/queries/availability-queries';
import { useClock } from '@client/shared/hooks/use-clock';
import { roomHourCells } from '@client/shared/lib/room-day';

/**
 * 시간 고르기의 하루 시간칸. 날짜를 바꾸는 동안 이전 칸을 보여주되,
 * `isStale`(이전 날짜 칸)인 동안에는 누를 수 없게 한다.
 */
export function useRoomDay(roomId: string, date: KstDate) {
  const clock = useClock();
  const day = useQuery({ ...availabilityQueries.byDate(date), placeholderData: keepPreviousData });
  return {
    cells: day.data ? roomHourCells(day.data, roomId, date, clock) : undefined,
    isStale: day.isPlaceholderData,
    isError: day.isError && !day.data,
    refetch: () => void day.refetch(),
  };
}
