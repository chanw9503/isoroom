/**
 * 방 사진 규격 (ADR 37, 계획 docs/superpowers/plans/2026-12-08-room-photo-upload.md).
 * 사장님 폰 브라우저가 이 규격으로 만들고, 서버가 다시 확인한다.
 */

/** 한 장을 세 벌로 만든다: 폰(640)·태블릿과 고해상도 폰(1280)·PC(1920). 장부에는 가운데(1280)만 적는다 */
export const PHOTO_WIDTHS = [640, 1280, 1920] as const;
export type PhotoWidth = (typeof PHOTO_WIDTHS)[number];

/** 장부에 적는 대표 크기 */
export const PHOTO_MAIN_WIDTH = 1280 satisfies PhotoWidth;

/** 가로:세로 = 4:3 */
export const photoHeightOf = (width: number) => (width * 3) / 4;

/** 크기마다 파일 크기 상한 (바이트). 임시 그림(public/images)과 같은 기준 */
export const PHOTO_MAX_BYTES = {
  640: 80 * 1024,
  1280: 250 * 1024,
  1920: 450 * 1024,
} as const satisfies Record<PhotoWidth, number>;

/** 방마다 사진 장수 상한. 넘으면 PHOTO_LIMIT */
export const MAX_PHOTOS_PER_ROOM = 8;

/** 사진 설명(화면 읽기용 글) 최대 글자 수 */
export const PHOTO_CAPTION_MAX = 80;

/** 손님이 사진을 받는 주소의 앞부분. 그 뒤는 R2 파일 이름 */
export const MEDIA_PATH = '/media/';

/** 이름 끝의 `-1280.<확장자>` */
const MAIN_SUFFIX = new RegExp(`-${PHOTO_MAIN_WIDTH}(\\.[a-z0-9]+)$`);

/** 대표(1280) 파일 이름·주소에서 다른 크기의 이름·주소를 만든다 (`…-1280.webp` → `…-640.webp`) */
export function photoVariantOf(main: string, width: PhotoWidth): string {
  return main.replace(MAIN_SUFFIX, `-${width}$1`);
}
