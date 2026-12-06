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

/** 업체의 예약 받는 방 하나 (없으면 undefined) */
export async function findActiveRoom(db: Db, studioId: string, roomId: string) {
  const [room] = await db
    .select()
    .from(rooms)
    .where(and(eq(rooms.id, roomId), eq(rooms.studioId, studioId), eq(rooms.isActive, true)));
  return room;
}
