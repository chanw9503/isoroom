/** 사진 크기 (px) */
export type PhotoDimensions = { width: number; height: number };

/** 자르는 위치: 세로 사진은 위·가운데·아래, 가로로 긴 사진은 왼쪽·가운데·오른쪽 */
export type CropPosition = 'start' | 'center' | 'end';

/** 원본에서 남길 4:3 영역 (px) */
export type CropRect = { x: number; y: number; width: number; height: number };

/** 4:3 사진의 세로 최소 (가로 1280). 이보다 작으면 1920 크기가 너무 흐려진다 */
const MIN_CROP_HEIGHT = 960;
/** 가장 큰 벌(1920×1440)의 세로. 열어 둘 때 이보다 크게 들고 있을 필요가 없다 */
const MAX_CROP_HEIGHT = 1440;
const RATIO = 4 / 3;

const OFFSET_SHARE: Record<CropPosition, number> = { start: 0, center: 0.5, end: 1 };

/** 어느 쪽을 잘라 내는지: 세로로 길면 위아래(vertical), 가로로 길면 좌우(horizontal) */
export function cropAxisOf({ width, height }: PhotoDimensions): 'vertical' | 'horizontal' | 'none' {
  const cropHeight = Math.round((width * 3) / 4);
  if (cropHeight < height) return 'vertical';
  if (cropHeight > height) return 'horizontal';
  return 'none';
}

/** 원본에서 고른 위치의 가장 큰 4:3 영역 */
export function cropRectOf(size: PhotoDimensions, position: CropPosition): CropRect {
  const axis = cropAxisOf(size);
  const share = OFFSET_SHARE[position];
  if (axis === 'vertical') {
    const height = Math.round((size.width * 3) / 4);
    return { x: 0, y: Math.round((size.height - height) * share), width: size.width, height };
  }
  if (axis === 'horizontal') {
    const width = Math.round(size.height * RATIO);
    return { x: Math.round((size.width - width) * share), y: 0, width, height: size.height };
  }
  return { x: 0, y: 0, ...size };
}

/** 잘라 낸 4:3의 세로가 960px보다 작으면 올리지 않는다 */
export function isTooSmall(size: PhotoDimensions): boolean {
  return cropRectOf(size, 'center').height < MIN_CROP_HEIGHT;
}

/**
 * 열어 둘 크기: 잘라 낸 4:3이 1920×1440보다 크면 그만큼으로 줄인다.
 * 4800만 화소 원본(약 190MB)을 창이 열린 내내 들고 있지 않게 (아이폰 사파리는 메모리 한도가 낮다).
 */
export function fitSizeOf(size: PhotoDimensions): PhotoDimensions {
  const scale = Math.min(1, MAX_CROP_HEIGHT / cropRectOf(size, 'center').height);
  return { width: Math.round(size.width * scale), height: Math.round(size.height * scale) };
}
