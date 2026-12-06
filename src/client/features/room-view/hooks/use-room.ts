import { useQuery } from '@tanstack/react-query';

import { ApiError } from '@client/api/api-client';
import { roomQueries } from '@client/api/queries/room-queries';

/** 방 하나. 없는 방(NOT_FOUND)은 다시 묻지 않고 `isMissing`으로 알린다. */
export function useRoom(roomId: string) {
  const room = useQuery(roomQueries.detail(roomId));
  const isMissing = room.error instanceof ApiError && room.error.code === 'NOT_FOUND';
  return {
    room: room.data,
    isMissing,
    isError: room.isError && !isMissing,
    refetch: () => void room.refetch(),
  };
}
