import { queryOptions } from '@tanstack/react-query';

import type { AdminPhotoRoom, AdminRoomPhoto } from '@shared/schemas/room-photo';

import { api, parseResponse } from '@client/api/api-client';

/** 사장님이 방금 바꾼 것만 보면 되므로 길게 둔다. 바꾸면 무효화한다 */
const PHOTO_STALE_MS = 5 * 60_000;

export const photoQueries = {
  all: () => ['admin', 'photos'] as const,
  /** 사진 메뉴의 방 목록 (장수, 대표 사진) */
  rooms: () =>
    queryOptions({
      queryKey: [...photoQueries.all(), 'rooms'] as const,
      queryFn: () =>
        parseResponse<{ rooms: AdminPhotoRoom[] }>(api.api.admin['room-photos'].$get()),
      staleTime: PHOTO_STALE_MS,
    }),
  /** 한 방의 사진 (앞이 대표) */
  byRoom: (roomId: string) =>
    queryOptions({
      queryKey: [...photoQueries.all(), 'room', { roomId }] as const,
      queryFn: () =>
        parseResponse<{ photos: AdminRoomPhoto[] }>(
          api.api.admin.rooms[':roomId'].photos.$get({ param: { roomId } }),
        ),
      staleTime: PHOTO_STALE_MS,
    }),
};
