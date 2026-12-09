import { and, asc, eq } from 'drizzle-orm';

import type { Db } from '../db/client';
import { rooms } from '../db/schema';

/** 업체의 예약 받는 방들 (목록 순서대로) */
export function findActiveRooms(db: Db, studioId: string) {
  return db
    .select()
    .from(rooms)
    .where(and(eq(rooms.studioId, studioId), eq(rooms.isActive, true)))
    .orderBy(asc(rooms.sortOrder), asc(rooms.id));
}

const activeRoomsOf = (studioId: string) =>
  and(eq(rooms.studioId, studioId), eq(rooms.isActive, true));

/** 검색용: 예약 받는 방 id만 (목록 순서대로). 3D 배치 같은 큰 칸은 읽지 않는다 */
export function findActiveRoomIds(db: Db, studioId: string) {
  return db
    .select({ id: rooms.id })
    .from(rooms)
    .where(activeRoomsOf(studioId))
    .orderBy(asc(rooms.sortOrder), asc(rooms.id));
}

/** 검색용: 예약 받는 방 하나의 이름만 (없으면 undefined) */
export async function findActiveRoomName(db: Db, studioId: string, roomId: string) {
  const [room] = await db
    .select({ name: rooms.name })
    .from(rooms)
    .where(and(eq(rooms.id, roomId), activeRoomsOf(studioId)));
  return room?.name;
}

/** 업체의 예약 받는 방 하나 (없으면 undefined) */
export async function findActiveRoom(db: Db, studioId: string, roomId: string) {
  const [room] = await db
    .select()
    .from(rooms)
    .where(and(eq(rooms.id, roomId), eq(rooms.studioId, studioId), eq(rooms.isActive, true)));
  return room;
}
