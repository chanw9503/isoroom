import { z } from 'zod';

import { MAX_PHOTOS_PER_ROOM, PHOTO_CAPTION_MAX } from '../constants/room-photos';

/** 손님 화면의 방 사진 한 장. src는 1280 주소이고 다른 크기는 같은 이름 규칙으로 찾는다 */
export const roomPhotoSchema = z.object({
  src: z.string(),
  alt: z.string(),
  /** 실제 방이 아닌 예시 그림이면 true (화면에 "예시 이미지" 표시) */
  isSample: z.boolean(),
});

/** 사장님 화면의 방 사진 한 장 */
export const adminRoomPhotoSchema = z.object({
  id: z.string(),
  src: z.string(),
  /** 사장님이 쓴 설명. 없으면 null (손님 화면은 "방 이름 사진 n"으로 읽어 줌) */
  caption: z.string().nullable(),
});

export const adminRoomPhotoListSchema = z.object({ photos: z.array(adminRoomPhotoSchema) });

/** 사진 메뉴의 방 목록 한 줄 */
export const adminPhotoRoomSchema = z.object({
  roomId: z.string(),
  name: z.string(),
  photoCount: z.number().int(),
  /** 첫 장(대표) 주소. 사진이 없으면 null */
  coverSrc: z.string().nullable(),
});

export const adminPhotoRoomListSchema = z.object({ rooms: z.array(adminPhotoRoomSchema) });

/** 설명: 앞뒤 공백을 지우고, 비면 null */
const captionSchema = z
  .string()
  .trim()
  .max(PHOTO_CAPTION_MAX)
  .transform((value) => (value === '' ? null : value));

/**
 * 올리기 칸 (파일 세 벌 말고). id는 화면이 미리 만든다: 같은 id로 다시 보내면 새로 만들지 않고 그 사진을 돌려준다.
 * 파일 이름에도 쓰이므로 UUID 모양만 받는다.
 */
export const uploadRoomPhotoFieldsSchema = z.object({
  id: z.uuid(),
  caption: captionSchema.optional().transform((value) => value ?? null),
});

export const updateRoomPhotoBodySchema = z.strictObject({
  caption: captionSchema.nullable().transform((value) => value ?? null),
});

/** 새 순서: 방의 사진 id 전부 (앞이 대표) */
export const reorderRoomPhotosBodySchema = z.strictObject({
  photoIds: z.array(z.string()).min(1).max(MAX_PHOTOS_PER_ROOM),
});

export type RoomPhoto = z.infer<typeof roomPhotoSchema>;
export type AdminRoomPhoto = z.infer<typeof adminRoomPhotoSchema>;
export type AdminPhotoRoom = z.infer<typeof adminPhotoRoomSchema>;
export type UploadRoomPhotoFields = z.infer<typeof uploadRoomPhotoFieldsSchema>;
