import {
  PHOTO_MAX_BYTES,
  PHOTO_WIDTHS,
  photoHeightOf,
  type PhotoWidth,
} from '@shared/constants/room-photos';

import {
  cropRectOf,
  fitSizeOf,
  type CropPosition,
  type CropRect,
  type PhotoDimensions,
} from './photo-crop';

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
 * 큰 사진은 1920×1440을 자를 만큼으로 줄여 들고 있는다 (원본은 바로 돌려준다).
 * 브라우저 그리기 기능을 쓰므로 테스트(jsdom)에서는 흉내 낸다.
 */
export async function openPhoto(file: File): Promise<OpenedPhoto> {
  const original = await createImageBitmap(file, { imageOrientation: 'from-image' });
  const fit = fitSizeOf(original);
  let bitmap = original;
  if (fit.width < original.width) {
    bitmap = await createImageBitmap(original, {
      resizeWidth: fit.width,
      resizeHeight: fit.height,
      resizeQuality: 'high',
    }).finally(() => original.close());
  }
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

type Format = { type: 'image/webp' | 'image/jpeg'; qualities: readonly number[] };

/** WebP로 저장할 수 있는지 1×1로 한 번만 본다. 못 하는 브라우저(옛 사파리)는 PNG를 돌려준다 → JPEG */
async function formatOf(): Promise<Format> {
  const probe = document.createElement('canvas');
  probe.width = 1;
  probe.height = 1;
  const blob = await toBlob(probe, 'image/webp', WEBP_QUALITIES[0]);
  return blob?.type === 'image/webp'
    ? { type: 'image/webp', qualities: WEBP_QUALITIES }
    : { type: 'image/jpeg', qualities: JPEG_QUALITIES };
}

/** 한 크기를 상한 안의 파일로 만든다. 화질을 낮춰도 끝내 크면 null */
async function encodeOne(
  canvas: HTMLCanvasElement,
  width: PhotoWidth,
  format: Format,
): Promise<Blob | null> {
  for (const quality of format.qualities) {
    const blob = await toBlob(canvas, format.type, quality);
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
  const format = await formatOf();
  // 큰 것부터 그린다 (캔버스 하나를 다시 쓰고, 끝나면 비워 메모리를 돌려준다. iOS 사파리는 늦게 돌려준다)
  const canvas = document.createElement('canvas');
  try {
    return await drawAll(canvas, photo.bitmap, rect, format);
  } finally {
    canvas.width = 0;
    canvas.height = 0;
  }
}

async function drawAll(
  canvas: HTMLCanvasElement,
  bitmap: ImageBitmap,
  rect: CropRect,
  format: Format,
): Promise<PhotoSet | null> {
  const set: Partial<PhotoSet> = {};
  for (const width of [...PHOTO_WIDTHS].reverse()) {
    canvas.width = width;
    canvas.height = photoHeightOf(width);
    const context = canvas.getContext('2d');
    if (!context) return null;
    context.imageSmoothingQuality = 'high';
    context.drawImage(
      bitmap,
      rect.x,
      rect.y,
      rect.width,
      rect.height,
      0,
      0,
      canvas.width,
      canvas.height,
    );
    const blob = await encodeOne(canvas, width, format);
    if (!blob) return null;
    set[width] = blob;
  }
  return set as PhotoSet;
}
