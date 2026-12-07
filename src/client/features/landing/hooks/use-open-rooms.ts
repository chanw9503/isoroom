import { useQuery } from '@tanstack/react-query';

import { availabilityQueries } from '@client/api/queries/availability-queries';
import { roomQueries } from '@client/api/queries/room-queries';
import { useClock } from '@client/shared/hooks/use-clock';

import { earliestFreeByRoom, landingDate } from '../utils/earliest-free';

/**
 * 랜딩이 보여주는 빈 방: 볼 날짜(오늘, 오늘이 끝났으면 내일), 연습실마다 가장 이른 빈 시간, 빈 방 수.
 * 아트홀 문의 링크를 만들 아트홀 id도 같은 방 목록에서 꺼낸다.
 */
export function useOpenRooms() {
  const clock = useClock();
  const { date, isToday } = landingDate(clock);
  const rooms = useQuery(roomQueries.list());
  const day = useQuery(availabilityQueries.byDate(date));

  const rows =
    rooms.data && day.data ? earliestFreeByRoom(rooms.data.rooms, day.data, clock) : undefined;
  // 받는 중이면 undefined, 못 받았거나 아트홀이 없으면 null
  const hallId = rooms.data
    ? (rooms.data.rooms.find((room) => room.bookingMode === 'inquiry')?.id ?? null)
    : rooms.isError
      ? null
      : undefined;

  function refetch() {
    if (rooms.isError) void rooms.refetch();
    if (day.isError) void day.refetch();
  }

  return {
    date,
    isToday,
    rows,
    freeCount: rows?.filter((row) => row.hour !== null).length,
    hallId,
    // 받아 둔 목록이 있으면 1분 새로 고침이 실패해도 목록을 그대로 둔다
    isError: rows === undefined && (rooms.isError || day.isError),
    refetch,
  };
}

export type OpenRooms = ReturnType<typeof useOpenRooms>;
