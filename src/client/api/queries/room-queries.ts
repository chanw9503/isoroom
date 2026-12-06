import { queryOptions } from '@tanstack/react-query';

import type { FloorLayout, RoomDetail, RoomSummary } from '@shared/schemas/room';

import { api, parseResponse } from '../api-client';

type RoomList = { rooms: RoomSummary[]; floorLayout: FloorLayout };

/** 방 목록과 층 배치. 업체·방 정보는 자주 바뀌지 않아 1시간 동안 다시 묻지 않는다. */
export const roomQueries = {
  all: () => ['rooms'] as const,
  list: () =>
    queryOptions({
      queryKey: [...roomQueries.all(), 'list'] as const,
      queryFn: () => parseResponse<RoomList>(api.api.rooms.$get()),
      staleTime: 60 * 60 * 1000,
    }),
  detail: (roomId: string) =>
    queryOptions({
      queryKey: [...roomQueries.all(), 'detail', { roomId }] as const,
      queryFn: () =>
        parseResponse<RoomDetail>(api.api.rooms[':roomId'].$get({ param: { roomId } })),
      staleTime: 60 * 60 * 1000,
    }),
};
