import type { ErrorCode } from '@shared/errors/error-codes';
import {
  MAX_PHOTOS_PER_ROOM,
  MEDIA_PATH,
  PHOTO_MAIN_WIDTH,
  PHOTO_MAX_BYTES,
  PHOTO_WIDTHS,
  photoHeightOf,
  photoVariantOf,
  type PhotoWidth,
} from '@shared/constants/room-photos';
import type { AdminPhotoRoom, AdminRoomPhoto, RoomPhoto } from '@shared/schemas/room-photo';
import type { Clock } from '@shared/time/kst';

import type { Db } from '../db/client';
import { AppError } from '../errors/app-error';
import { readImageHeader, type ImageHeader } from '../lib/image-header';
import { mapDbError } from '../repositories/map-db-error';
import {
  deletePhoto,
  findRoomPhoto,
  findRoomPhotos,
  findStudioPhotos,
  insertPhotoWithinLimit,
  updatePhotoCaption,
  updatePhotoOrder,
} from '../repositories/room-media';
import { findActiveRoom, findActiveRooms } from '../repositories/rooms';

type PhotoRow = { id: string; r2Key: string; caption: string | null };
type RoomTarget = { studioId: string; roomId: string };
type PhotoTarget = RoomTarget & { photoId: string };

const FORMATS = {
  webp: { ext: 'webp', contentType: 'image/webp' },
  jpeg: { ext: 'jpg', contentType: 'image/jpeg' },
} as const satisfies Record<ImageHeader['format'], { ext: string; contentType: string }>;

const srcOf = (r2Key: string) => `${MEDIA_PATH}${r2Key}`;

/** 대표(1280) 파일 이름으로 세 벌의 이름 */
const allKeysOf = (mainKey: string) => PHOTO_WIDTHS.map((w) => photoVariantOf(mainKey, w));

function toAdminPhoto(row: PhotoRow): AdminRoomPhoto {
  return { id: row.id, src: srcOf(row.r2Key), caption: row.caption };
}

async function requireRoom(db: Db, { studioId, roomId }: RoomTarget) {
  const room = await findActiveRoom(db, studioId, roomId);
  if (!room) throw new AppError('NOT_FOUND');
  return room;
}

/**
 * 세 벌이 규격(형식 하나, 가로 640·1280·1920, 4:3, 크기 상한)에 맞는지 확인하고 형식을 돌려준다.
 * 틀린 벌은 fields에 `w<가로>`로 알린다. 확장자·Content-Type은 보지 않고 파일 머리만 믿는다.
 */
function checkPhotoFiles(files: Record<PhotoWidth, Uint8Array>): ImageHeader['format'] {
  const fields: Record<string, ErrorCode> = {};
  const formats = new Set<ImageHeader['format']>();
  for (const width of PHOTO_WIDTHS) {
    const file = files[width];
    const header = readImageHeader(file);
    const fits =
      header !== null &&
      file.byteLength <= PHOTO_MAX_BYTES[width] &&
      header.width === width &&
      header.height === photoHeightOf(width);
    if (header) formats.add(header.format);
    if (!fits) fields[`w${width}`] = 'VALIDATION';
  }
  const [format] = formats;
  if (Object.keys(fields).length > 0 || formats.size !== 1 || !format) {
    throw new AppError('VALIDATION', Object.keys(fields).length > 0 ? fields : { _: 'VALIDATION' });
  }
  return format;
}

/** 사장님 화면: 이 방의 사진들 (앞이 대표) */
export async function listRoomPhotos(db: Db, target: RoomTarget): Promise<AdminRoomPhoto[]> {
  await requireRoom(db, target);
  return (await findRoomPhotos(db, target.studioId, target.roomId)).map(toAdminPhoto);
}

/** 사진 메뉴의 방 목록: 예약 받는 방마다 장수와 대표 사진 */
export async function listPhotoRooms(db: Db, studioId: string): Promise<AdminPhotoRoom[]> {
  const [rooms, photos] = await Promise.all([
    findActiveRooms(db, studioId),
    findStudioPhotos(db, studioId),
  ]);
  return rooms.map((room) => {
    const own = photos.filter((p) => p.roomId === room.id);
    return {
      roomId: room.id,
      name: room.name,
      photoCount: own.length,
      coverSrc: own[0] ? srcOf(own[0].r2Key) : null,
    };
  });
}

/** 손님 방 보기의 사진들. 설명이 없으면 "방 이름 사진 n"으로 읽어 준다 */
export async function guestRoomPhotos(
  db: Db,
  room: { studioId: string; id: string; name: string },
): Promise<RoomPhoto[]> {
  const rows = await findRoomPhotos(db, room.studioId, room.id);
  return rows.map((row, index) => ({
    src: srcOf(row.r2Key),
    alt: row.caption ?? `${room.name} 사진 ${index + 1}`,
    isSample: false,
  }));
}

/**
 * 사진 한 장(세 벌)을 올린다. 파일 → R2, 장부 한 줄(맨 뒤 순서) 순서로 저장하고,
 * 장부 쓰기가 실패하거나 장수를 넘으면 올린 파일을 지운다.
 * 같은 id가 이미 있으면 새로 만들지 않고 그 사진을 돌려준다 (다시 시도해도 한 장).
 */
export async function uploadRoomPhoto(
  db: Db,
  bucket: R2Bucket,
  clock: Clock,
  input: RoomTarget & {
    id: string;
    caption: string | null;
    files: Record<PhotoWidth, Uint8Array>;
  },
): Promise<AdminRoomPhoto> {
  const { studioId, roomId, id, caption, files } = input;
  await requireRoom(db, input);
  const existing = await findRoomPhoto(db, studioId, roomId, id);
  if (existing) return toAdminPhoto(existing);

  const format = checkPhotoFiles(files);
  if ((await findRoomPhotos(db, studioId, roomId)).length >= MAX_PHOTOS_PER_ROOM) {
    throw new AppError('PHOTO_LIMIT');
  }

  const { ext, contentType } = FORMATS[format];
  const r2Key = `rooms/${roomId}/${id}-${PHOTO_MAIN_WIDTH}.${ext}`;
  await Promise.all(
    PHOTO_WIDTHS.map((w) =>
      bucket.put(photoVariantOf(r2Key, w), files[w], { httpMetadata: { contentType } }),
    ),
  );

  const removeFiles = () => bucket.delete(allKeysOf(r2Key));
  let inserted: boolean;
  try {
    inserted = await insertPhotoWithinLimit(
      db,
      { id, studioId, roomId, r2Key, caption, createdAt: clock.now() },
      MAX_PHOTOS_PER_ROOM,
    );
  } catch (error) {
    await removeFiles();
    const mapped = mapDbError(error);
    if (mapped instanceof AppError) throw mapped;
    if (mapped.kind !== 'photo-id-replay')
      throw new AppError('INTERNAL', undefined, { cause: error });
    // 같은 id가 동시에 두 번 왔다: 먼저 저장된 사진을 돌려준다
    const winner = await findRoomPhoto(db, studioId, roomId, id);
    if (!winner) throw new AppError('INTERNAL', undefined, { cause: error });
    return toAdminPhoto(winner);
  }
  if (!inserted) {
    await removeFiles();
    throw new AppError('PHOTO_LIMIT');
  }
  return { id, src: srcOf(r2Key), caption };
}

/** 방 사진의 새 순서 (앞이 대표). 방의 사진 전부가 한 번씩 있어야 한다 */
export async function reorderRoomPhotos(
  db: Db,
  input: RoomTarget & { photoIds: readonly string[] },
): Promise<AdminRoomPhoto[]> {
  await requireRoom(db, input);
  const current = new Set(
    (await findRoomPhotos(db, input.studioId, input.roomId)).map((p) => p.id),
  );
  const asked = new Set(input.photoIds);
  const same =
    asked.size === input.photoIds.length &&
    asked.size === current.size &&
    [...asked].every((id) => current.has(id));
  if (!same) throw new AppError('VALIDATION', { photoIds: 'VALIDATION' });
  await updatePhotoOrder(db, input);
  return listRoomPhotos(db, input);
}

/** 사진 설명을 바꾸거나(null이면) 지운다 */
export async function updateRoomPhotoCaption(
  db: Db,
  input: PhotoTarget & { caption: string | null },
): Promise<AdminRoomPhoto> {
  if (!(await updatePhotoCaption(db, input))) throw new AppError('NOT_FOUND');
  const row = await findRoomPhoto(db, input.studioId, input.roomId, input.photoId);
  if (!row) throw new AppError('NOT_FOUND');
  return toAdminPhoto(row);
}

/** 사진을 지운다: 장부 줄을 먼저 지우고(손님에게 바로 안 보임) 파일 세 벌을 지운다 */
export async function deleteRoomPhoto(db: Db, bucket: R2Bucket, target: PhotoTarget) {
  const r2Key = await deletePhoto(db, target);
  if (!r2Key) throw new AppError('NOT_FOUND');
  await bucket.delete(allKeysOf(r2Key));
}
