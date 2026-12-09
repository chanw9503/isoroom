import type { RoomPhoto } from '@shared/schemas/room-photo';
import { roomSceneSchema, type RoomScene } from '@shared/schemas/room-scene';
import {
  floorLayoutSchema,
  type FloorLayout,
  type RoomDetail,
  type RoomSummary,
} from '@shared/schemas/room';

import type { Db } from '../db/client';
import { AppError } from '../errors/app-error';
import { findRoomPhotos, findStudioPhotos } from '../repositories/room-media';
import { findActiveRoom, findActiveRooms } from '../repositories/rooms';
import { findStudio } from '../repositories/studios';
import { toGuestPhotos } from './room-photos';

type RoomRow = Awaited<ReturnType<typeof findActiveRooms>>[number];

function toSummary(room: RoomRow, photos: readonly RoomPhoto[]): RoomSummary {
  return {
    id: room.id,
    name: room.name,
    kind: room.kind,
    bookingMode: room.bookingMode,
    capacity: room.capacity,
    hourlyRate: room.hourlyRate,
    equipment: room.equipment,
    layout3d: room.layout3d,
    coverPhoto: photos[0] ?? null,
  };
}

/** 손님 방 목록. 방마다 첫 사진 한 장을 대표 사진으로 붙인다 */
export async function listRooms(db: Db, studioId: string): Promise<RoomSummary[]> {
  const [rooms, photoRows] = await Promise.all([
    findActiveRooms(db, studioId),
    findStudioPhotos(db, studioId),
  ]);
  const byRoom = Map.groupBy(photoRows, (row) => row.roomId);
  return rooms.map((room) =>
    toSummary(room, toGuestPhotos((byRoom.get(room.id) ?? []).slice(0, 1), room.name)),
  );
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
  const photos = toGuestPhotos(photoRows, room.name);
  return {
    ...toSummary(room, photos),
    gltfUrl: room.gltfUrl,
    scene3d: toScene3d(room.scene3d),
    photos,
  };
}

/** 검색용: 예약 받는 방의 이름 (없는 방·쉬는 방이면 undefined) */
export async function findRoomName(
  db: Db,
  studioId: string,
  roomId: string,
): Promise<string | undefined> {
  return (await findActiveRoom(db, studioId, roomId))?.name;
}

/** 검색용: 예약 받는 방 id 목록 (사이트맵) */
export async function listRoomIds(db: Db, studioId: string): Promise<string[]> {
  return (await findActiveRooms(db, studioId)).map((room) => room.id);
}
