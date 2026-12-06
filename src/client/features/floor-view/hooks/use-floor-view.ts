import { keepPreviousData, useQuery } from '@tanstack/react-query';

import type { KstDate } from '@shared/time/kst';

import { availabilityQueries } from '@client/api/queries/availability-queries';
import { roomQueries } from '@client/api/queries/room-queries';

import type { FloorView } from '../types';

/**
 * 층 지도가 데이터를 받는 유일한 곳: 방 목록(층 배치 포함) + 그날 빈 시간표.
 * 날짜를 바꾸는 동안 이전 지도를 보여주되, `isPlaceholderData`인 동안에는 방을 누를 수 없게 한다
 * (이전 날짜 상태로 고르는 사고 방지).
 */
export function useFloorView(date: KstDate) {
  const rooms = useQuery(roomQueries.list());
  const day = useQuery({ ...availabilityQueries.byDate(date), placeholderData: keepPreviousData });

  const data: FloorView | undefined =
    rooms.data && day.data
      ? { rooms: rooms.data.rooms, floor: rooms.data.floorLayout, day: day.data }
      : undefined;

  function refetch() {
    if (rooms.isError) void rooms.refetch();
    if (day.isError) void day.refetch();
  }

  return {
    data,
    isPlaceholderData: day.isPlaceholderData,
    isError: rooms.isError || day.isError,
    refetch,
  };
}
