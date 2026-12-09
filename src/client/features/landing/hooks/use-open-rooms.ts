import { useQuery } from '@tanstack/react-query';

import type { RoomSummary } from '@shared/schemas/room';
import type { KstDate } from '@shared/time/kst';

import { availabilityQueries } from '@client/api/queries/availability-queries';
import { roomQueries } from '@client/api/queries/room-queries';
import { useClock } from '@client/shared/hooks/use-clock';
import { useHydrated } from '@client/shared/hooks/use-hydrated';

import { earliestFreeByRoom, landingDate } from '../utils/earliest-free';

/** 랜딩이 보는 날: 오늘, 오늘 영업이 끝났으면 내일 */
export type LandingDay = { date: KstDate; /** '오늘' 또는 '내일' */ dayWord: string };

/**
 * 랜딩이 보여주는 빈 방: 볼 날짜(오늘, 오늘이 끝났으면 내일), 연습실마다 가장 이른 빈 시간, 빈 방 수.
 * 아트홀 문의 링크를 만들 아트홀 id도 같은 방 목록에서 꺼낸다.
 * 미리 그린 랜딩을 이어받기 전에는 날짜도 빈 방도 "아직 모름"으로 준다 (빌드 때 날짜가 남지 않게, ADR 42).
 */
export function useOpenRooms() {
  const hydrated = useHydrated();
  const clock = useClock();
  const { date, isToday } = landingDate(clock);
  const rooms = useQuery(roomQueries.list());
  const day = useQuery(availabilityQueries.byDate(date));

  if (!hydrated) {
    return {
      day: undefined,
      rows: undefined,
      freeCount: undefined,
      hallId: undefined,
      isError: false,
      refetch,
    };
  }

  const rows =
    rooms.data && day.data ? earliestFreeByRoom(rooms.data.rooms, day.data, clock) : undefined;
  const hallId = hallIdOf(rooms.data?.rooms, rooms.isError);

  function refetch() {
    if (rooms.isError) void rooms.refetch();
    if (day.isError) void day.refetch();
  }

  return {
    day: { date, dayWord: isToday ? '오늘' : '내일' } satisfies LandingDay,
    rows,
    freeCount: rows?.filter((row) => row.hour !== null).length,
    hallId,
    // 받아 둔 목록이 있으면 1분 새로 고침이 실패해도 목록을 그대로 둔다
    isError: rows === undefined && (rooms.isError || day.isError),
    refetch,
  };
}

/** 아트홀 방 id. 받는 중이면 undefined, 못 받았거나 아트홀이 없으면 null */
function hallIdOf(rooms: RoomSummary[] | undefined, isError: boolean): string | null | undefined {
  if (rooms) return rooms.find((room) => room.bookingMode === 'inquiry')?.id ?? null;
  return isError ? null : undefined;
}
