import { and, asc, eq, sql } from 'drizzle-orm';

import type { Db } from '../db/client';
import { roomMedia } from '../db/schema';
import { changesOf } from './batch-result';

type NewPhoto = {
  id: string;
  studioId: string;
  roomId: string;
  r2Key: string;
  caption: string | null;
  createdAt: number;
};

type PhotoTarget = { studioId: string; roomId: string; photoId: string };

/** 사진 순서: sort_order가 작은 것이 앞(대표) */
const PHOTO_ORDER = [asc(roomMedia.sortOrder), asc(roomMedia.createdAt), asc(roomMedia.id)];

const isPhoto = eq(roomMedia.kind, 'photo');

/** 이 업체·방의 사진 한 장 */
const photoWhere = ({ studioId, roomId, photoId }: PhotoTarget) =>
  and(
    eq(roomMedia.id, photoId),
    eq(roomMedia.studioId, studioId),
    eq(roomMedia.roomId, roomId),
    isPhoto,
  );

/** 이 방의 사진들 (앞이 대표) */
export function findRoomPhotos(db: Db, studioId: string, roomId: string) {
  return db
    .select()
    .from(roomMedia)
    .where(and(eq(roomMedia.studioId, studioId), eq(roomMedia.roomId, roomId), isPhoto))
    .orderBy(...PHOTO_ORDER);
}

/** 이 업체의 사진 전부 (방마다 앞이 대표) */
export function findStudioPhotos(db: Db, studioId: string) {
  return db
    .select()
    .from(roomMedia)
    .where(and(eq(roomMedia.studioId, studioId), isPhoto))
    .orderBy(...PHOTO_ORDER);
}

/** 이 업체의 사진 하나, 방과 상관없이 (없으면 undefined). 같은 id 다시 보내기 확인용 */
export async function findPhotoById(db: Db, studioId: string, photoId: string) {
  const [row] = await db
    .select()
    .from(roomMedia)
    .where(and(eq(roomMedia.id, photoId), eq(roomMedia.studioId, studioId)));
  return row;
}

/**
 * 사진 한 줄을 맨 뒤 순서로 넣는다. 방의 사진이 이미 max장이면 넣지 않는다 (한 문장이라 동시 요청에도 넘지 않음).
 * 넣었으면 true.
 */
export async function insertPhotoWithinLimit(db: Db, photo: NewPhoto, max: number) {
  const sameRoom = sql`studio_id = ${photo.studioId} AND room_id = ${photo.roomId} AND kind = 'photo'`;
  const result = await db.run(sql`
    INSERT INTO room_media (id, studio_id, room_id, kind, r2_key, sort_order, caption, created_at)
    SELECT ${photo.id}, ${photo.studioId}, ${photo.roomId}, 'photo', ${photo.r2Key},
      COALESCE((SELECT MAX(sort_order) FROM room_media WHERE ${sameRoom}), -1) + 1,
      ${photo.caption}, ${photo.createdAt}
    WHERE (SELECT COUNT(*) FROM room_media WHERE ${sameRoom}) < ${max}
  `);
  return changesOf(result) === 1;
}

/** 방 사진의 새 순서 (앞이 0). 한 batch로 저장한다 */
export async function updatePhotoOrder(
  db: Db,
  { studioId, roomId, photoIds }: { studioId: string; roomId: string; photoIds: readonly string[] },
) {
  const [first, ...rest] = photoIds.map((photoId, index) =>
    db.update(roomMedia).set({ sortOrder: index }).where(photoWhere({ studioId, roomId, photoId })),
  );
  if (first) await db.batch([first, ...rest]);
}

/** 설명을 바꾸고 바뀐 줄을 돌려준다. 없는 사진이면 undefined */
export async function updatePhotoCaption(
  db: Db,
  { caption, ...target }: PhotoTarget & { caption: string | null },
) {
  const [row] = await db.update(roomMedia).set({ caption }).where(photoWhere(target)).returning();
  return row;
}

/** 사진 한 줄을 지우고 그 파일 이름(1280)을 돌려준다. 없으면 undefined */
export async function deletePhoto(db: Db, target: PhotoTarget) {
  const [row] = await db
    .delete(roomMedia)
    .where(photoWhere(target))
    .returning({ r2Key: roomMedia.r2Key });
  return row?.r2Key;
}
