import type { RoomDetail, RoomSummary } from '@shared/schemas/room';

import type { Db } from '../db/client';
import { AppError } from '../errors/app-error';
import { findActiveRoom, findActiveRooms } from '../repositories/rooms';

type RoomRow = Awaited<ReturnType<typeof findActiveRooms>>[number];

function toSummary(room: RoomRow): RoomSummary {
  return {
    id: room.id,
    name: room.name,
    kind: room.kind,
    bookingMode: room.bookingMode,
    capacity: room.capacity,
    hourlyRate: room.hourlyRate,
    equipment: room.equipment,
    layout3d: room.layout3d,
  };
}

export async function listRooms(db: Db, studioId: string): Promise<RoomSummary[]> {
  return (await findActiveRooms(db, studioId)).map(toSummary);
}

/** 방 하나. 없거나 다른 업체 방이거나 예약을 안 받으면 NOT_FOUND. */
export async function getRoom(db: Db, studioId: string, roomId: string): Promise<RoomDetail> {
  const room = await findActiveRoom(db, studioId, roomId);
  if (!room) throw new AppError('NOT_FOUND');
  return { ...toSummary(room), gltfUrl: room.gltfUrl };
}
