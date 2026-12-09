import {
  PHOTO_MAIN_WIDTH,
  PHOTO_WIDTHS,
  photoHeightOf,
  photoVariantOf,
} from '@shared/constants/room-photos';
import type { RoomPhoto } from '@shared/schemas/room-photo';

import { ROOM_PHOTOS } from './sample-room-photos';

/** 방 사진 한 장. src는 가로 1280 파일이고, 640·1920은 같은 이름 규칙으로 찾는다 */
export type { RoomPhoto };

/** 방 id → 사진 목록 (첫 장이 대표 사진) */
export type RoomPhotoCatalog = Record<string, readonly RoomPhoto[]>;

/** 사진 원본 비율 4:3 (img의 width·height로 자리를 먼저 잡는다) */
export const PHOTO_SIZE = {
  width: PHOTO_MAIN_WIDTH,
  height: photoHeightOf(PHOTO_MAIN_WIDTH),
} as const;

/**
 * 화면에 보이는 사진 폭 (img sizes). 폰은 화면 폭 전체, PC는 왼쪽 열이다
 * (틀 좌우 여백 80px + 오른쪽 예약 패널 420px + 왼쪽 열 오른쪽 여백 40px을 빼고,
 * 틀이 1152px에서 멈추므로 최대 612px). RoomViewDesktop의 폭을 바꾸면 같이 고친다.
 */
export const PHOTO_SIZES =
  '(min-width: 1152px) 612px, (min-width: 1024px) calc(100vw - 540px), 100vw';

const NO_PHOTOS: readonly RoomPhoto[] = [];

/** 방 사진 목록. 사진이 없는 방은 빈 목록 (그림 자리는 3D 또는 사진 준비 중) */
export function roomPhotos(
  roomId: string,
  catalog: RoomPhotoCatalog = ROOM_PHOTOS,
): readonly RoomPhoto[] {
  return catalog[roomId] ?? NO_PHOTOS;
}

/** 손님에게 보여 줄 사진: 사장님이 올린 사진이 있으면 그것, 없으면 임시 그림 */
export function displayPhotos(
  room: { id: string; photos: readonly RoomPhoto[] },
  catalog: RoomPhotoCatalog = ROOM_PHOTOS,
): readonly RoomPhoto[] {
  return room.photos.length > 0 ? room.photos : roomPhotos(room.id, catalog);
}

/** 목록에 쓸 대표 사진 한 장: 사장님이 올린 첫 장이 있으면 그것, 없으면 임시 그림 첫 장, 둘 다 없으면 null */
export function coverPhotoOf(
  room: { id: string; coverPhoto: RoomPhoto | null },
  catalog: RoomPhotoCatalog = ROOM_PHOTOS,
): RoomPhoto | null {
  return room.coverPhoto ?? roomPhotos(room.id, catalog)[0] ?? null;
}

/** 1280 주소로 세 벌의 srcset을 만든다 ('…-640.webp 640w, …'). WebP·JPEG 모두 */
export function photoSrcSet(src: string) {
  return PHOTO_WIDTHS.map((width) => `${photoVariantOf(src, width)} ${width}w`).join(', ');
}
