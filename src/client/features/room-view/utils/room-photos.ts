import { ROOM_PHOTOS } from '../constants';

/** 방 사진 한 장. src는 가로 1280 파일이고, 640·1920은 같은 이름 규칙으로 찾는다 */
export type RoomPhoto = {
  src: string;
  alt: string;
  /** 실사진이 오기 전 임시 그림이면 true. 화면에 "예시 이미지"라고 적는다 */
  isSample: boolean;
};

/** 방 id → 사진 목록 (첫 장이 대표 사진) */
export type RoomPhotoCatalog = Record<string, readonly RoomPhoto[]>;

/** 사진 크기 세 벌 (가로 px). 계획: docs/superpowers/plans/2026-12-08-room-photos.md#사진-규격 */
const PHOTO_WIDTHS = [640, 1280, 1920] as const;

/** 사진 원본 비율 4:3 (img의 width·height로 자리를 먼저 잡는다) */
export const PHOTO_SIZE = { width: 1280, height: 960 } as const;

/**
 * 화면에 보이는 사진 폭 (img sizes). 폰은 화면 폭 전체, PC는 왼쪽 열이다
 * (오른쪽 예약 패널 480px + 왼쪽 열 안쪽 여백 88px을 빼고, 틀이 1440px에서 멈추므로 최대 872px).
 */
export const PHOTO_SIZES =
  '(min-width: 1440px) 872px, (min-width: 1024px) calc(100vw - 568px), 100vw';

const NO_PHOTOS: readonly RoomPhoto[] = [];

/** 방 사진 목록. 사진이 없는 방은 빈 목록 (그림 자리는 3D 또는 사진 준비 중) */
export function roomPhotos(
  roomId: string,
  catalog: RoomPhotoCatalog = ROOM_PHOTOS,
): readonly RoomPhoto[] {
  return catalog[roomId] ?? NO_PHOTOS;
}

/** 1280 주소로 세 벌의 srcset을 만든다 ('…-640.webp 640w, …') */
export function photoSrcSet(src: string) {
  return PHOTO_WIDTHS.map(
    (width) => `${src.replace(/-1280\.webp$/, `-${width}.webp`)} ${width}w`,
  ).join(', ');
}
