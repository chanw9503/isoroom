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

/** 이 방의 사진들 (앞이 대표) */
export function findRoomPhotos(db: Db, studioId: string, roomId: string) {
  return db
    .select()
    .from(roomMedia)
    .where(
      and(
        eq(roomMedia.studioId, studioId),
        eq(roomMedia.roomId, roomId),
        eq(roomMedia.kind, 'photo'),
      ),
    )
    .orderBy(asc(roomMedia.sortOrder), asc(roomMedia.createdAt), asc(roomMedia.id));
}

/** 이 업체의 사진 전부 (방마다 앞이 대표) */
export function findStudioPhotos(db: Db, studioId: string) {
  return db
    .select()
    .from(roomMedia)
    .where(and(eq(roomMedia.studioId, studioId), eq(roomMedia.kind, 'photo')))
    .orderBy(asc(roomMedia.sortOrder), asc(roomMedia.createdAt), asc(roomMedia.id));
}

/** 이 업체의 사진 하나, 방과 상관없이 (없으면 undefined). 같은 id 다시 보내기 확인용 */
export async function findPhotoById(db: Db, studioId: string, photoId: string) {
  const [row] = await db
    .select()
    .from(roomMedia)
    .where(and(eq(roomMedia.id, photoId), eq(roomMedia.studioId, studioId)));
  return row;
}

/** 이 업체·방의 사진 하나 (없으면 undefined) */
export async function findRoomPhoto(db: Db, studioId: string, roomId: string, photoId: string) {
  const [row] = await db
    .select()
    .from(roomMedia)
    .where(
      and(
        eq(roomMedia.id, photoId),
        eq(roomMedia.studioId, studioId),
        eq(roomMedia.roomId, roomId),
        eq(roomMedia.kind, 'photo'),
      ),
    );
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
  const [first, ...rest] = photoIds.map((id, index) =>
    db
      .update(roomMedia)
      .set({ sortOrder: index })
      .where(
        and(eq(roomMedia.id, id), eq(roomMedia.studioId, studioId), eq(roomMedia.roomId, roomId)),
      ),
  );
  if (first) await db.batch([first, ...rest]);
}

/** 설명을 바꾼다. 바뀐 줄이 없으면(없는 사진) false */
export async function updatePhotoCaption(
  db: Db,
  {
    studioId,
    roomId,
    photoId,
    caption,
  }: { studioId: string; roomId: string; photoId: string; caption: string | null },
) {
  const result = await db
    .update(roomMedia)
    .set({ caption })
    .where(
      and(
        eq(roomMedia.id, photoId),
        eq(roomMedia.studioId, studioId),
        eq(roomMedia.roomId, roomId),
      ),
    );
  return changesOf(result) === 1;
}

/** 사진 한 줄을 지우고 그 파일 이름(1280)을 돌려준다. 없으면 undefined */
export async function deletePhoto(
  db: Db,
  { studioId, roomId, photoId }: { studioId: string; roomId: string; photoId: string },
) {
  const [row] = await db
    .delete(roomMedia)
    .where(
      and(
        eq(roomMedia.id, photoId),
        eq(roomMedia.studioId, studioId),
        eq(roomMedia.roomId, roomId),
      ),
    )
    .returning({ r2Key: roomMedia.r2Key });
  return row?.r2Key;
}
