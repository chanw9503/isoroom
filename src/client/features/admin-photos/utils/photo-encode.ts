import {
  PHOTO_MAX_BYTES,
  PHOTO_WIDTHS,
  photoHeightOf,
  type PhotoWidth,
} from '@shared/constants/room-photos';

import { cropRectOf, type CropPosition, type PhotoDimensions } from './photo-crop';

/** 열어 둔 사진: 크기, 미리보기 주소. 다 쓰면 close()로 메모리를 돌려준다 */
export type OpenedPhoto = PhotoDimensions & {
  previewUrl: string;
  bitmap?: ImageBitmap;
  close: () => void;
};

/** 세 벌 (가로 640·1280·1920) */
export type PhotoSet = Record<PhotoWidth, Blob>;

/** 화질을 이 순서로 낮춰 가며 크기 상한 안에 맞춘다 */
const WEBP_QUALITIES = [0.78, 0.7, 0.6] as const;
const JPEG_QUALITIES = [0.82, 0.72, 0.62] as const;

/**
 * 고른 사진을 연다. 아이폰 세로 사진도 방향을 맞춰(EXIF) 실제 보이는 크기로 잰다.
 * 브라우저 그리기 기능을 쓰므로 테스트(jsdom)에서는 흉내 낸다.
 */
export async function openPhoto(file: File): Promise<OpenedPhoto> {
  const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
  const previewUrl = URL.createObjectURL(file);
  return {
    width: bitmap.width,
    height: bitmap.height,
    bitmap,
    previewUrl,
    close: () => {
      bitmap.close();
      URL.revokeObjectURL(previewUrl);
    },
  };
}

function toBlob(canvas: HTMLCanvasElement, type: string, quality: number): Promise<Blob | null> {
  return new Promise((resolve) => canvas.toBlob(resolve, type, quality));
}

/** 한 크기를 그려 상한 안의 파일로 만든다. WebP를 못 만드는 브라우저(옛 사파리)는 JPEG. 끝내 크면 null */
async function encodeOne(canvas: HTMLCanvasElement, width: PhotoWidth): Promise<Blob | null> {
  const probe = await toBlob(canvas, 'image/webp', WEBP_QUALITIES[0]);
  const isWebp = probe?.type === 'image/webp';
  const [type, qualities] = isWebp
    ? (['image/webp', WEBP_QUALITIES] as const)
    : (['image/jpeg', JPEG_QUALITIES] as const);
  for (const quality of qualities) {
    const blob =
      quality === WEBP_QUALITIES[0] && isWebp ? probe : await toBlob(canvas, type, quality);
    if (blob && blob.size <= PHOTO_MAX_BYTES[width]) return blob;
  }
  return null;
}

/**
 * 고른 위치의 4:3을 잘라 세 벌로 만든다. 캔버스로 다시 그리므로 촬영 위치(GPS)·기기 정보가 빠진다.
 * 크기 상한 안에 못 맞추면 null ("사진이 너무 복잡해요").
 */
export async function encodePhotoSet(
  photo: OpenedPhoto,
  position: CropPosition,
): Promise<PhotoSet | null> {
  if (!photo.bitmap) return null;
  const rect = cropRectOf(photo, position);
  const set: Partial<PhotoSet> = {};
  // 큰 것부터 그린다 (캔버스 하나를 다시 쓴다)
  const canvas = document.createElement('canvas');
  for (const width of [...PHOTO_WIDTHS].reverse()) {
    canvas.width = width;
    canvas.height = photoHeightOf(width);
    const context = canvas.getContext('2d');
    if (!context) return null;
    context.imageSmoothingQuality = 'high';
    context.drawImage(
      photo.bitmap,
      rect.x,
      rect.y,
      rect.width,
      rect.height,
      0,
      0,
      canvas.width,
      canvas.height,
    );
    const blob = await encodeOne(canvas, width);
    if (!blob) return null;
    set[width] = blob;
  }
  return set as PhotoSet;
}
