import { roomSceneSchema, type RoomScene } from '@shared/schemas/room-scene';
import {
  floorLayoutSchema,
  type FloorLayout,
  type RoomDetail,
  type RoomSummary,
} from '@shared/schemas/room';

import type { Db } from '../db/client';
import { AppError } from '../errors/app-error';
import { findRoomPhotos } from '../repositories/room-media';
import { findActiveRoom, findActiveRooms } from '../repositories/rooms';
import { findStudio } from '../repositories/studios';
import { toGuestPhotos } from './room-photos';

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

/**
 * 홈 지도용 층 배치 (크기와 문만). 업체가 없으면 설정 실수라 INTERNAL.
 * 장부의 값 모양이 틀리면 내용을 내보내지 않고 INTERNAL.
 */
export async function getFloorLayout(db: Db, studioId: string): Promise<FloorLayout> {
  const studio = await findStudio(db, studioId);
  // 이 서버가 맡은 업체가 장부에 없으면 설정 실수다 (손님에게 '없음'이 아니라 서버 오류)
  if (!studio) throw new AppError('INTERNAL');
  const parsed = floorLayoutSchema.safeParse(studio.floorLayout);
  if (!parsed.success) throw new AppError('INTERNAL', undefined, { cause: parsed.error });
  return parsed.data;
}

/**
 * 장부의 방 안 3D 배치. 비었거나 모양이 틀리면 null (화면은 사진 자리).
 * 3D가 없어도 예약은 2D로 되므로 오류로 만들지 않는다 (절대 규칙 8).
 */
function toScene3d(value: unknown): RoomScene | null {
  if (value == null) return null;
  const parsed = roomSceneSchema.safeParse(value);
  return parsed.success ? parsed.data : null;
}

/** 방 하나. 없거나 다른 업체 방이거나 예약을 안 받으면 NOT_FOUND. */
export async function getRoom(db: Db, studioId: string, roomId: string): Promise<RoomDetail> {
  const [room, photoRows] = await Promise.all([
    findActiveRoom(db, studioId, roomId),
    findRoomPhotos(db, studioId, roomId),
  ]);
  if (!room) throw new AppError('NOT_FOUND');
  return {
    ...toSummary(room),
    gltfUrl: room.gltfUrl,
    scene3d: toScene3d(room.scene3d),
    photos: toGuestPhotos(photoRows, room.name),
  };
}
