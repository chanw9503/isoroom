import type { RoomSize } from '@shared/schemas/room-scene';

/** 카메라 화각 (도) */
export const CAMERA_FOV = 35;
/** 방 가운데에서 바라보는 높이 (미터) */
const TARGET_HEIGHT = 0.95;
/** 방 높이 (room-shell의 WALL_HEIGHT와 같음. three를 가져오지 않으려고 숫자로 둠) */
const ROOM_HEIGHT = 2.6;
/** 세로로 긴 화면(폰)에서 조금 더 물러서는 비율 */
const PORTRAIT_FIT = 1.12;

/**
 * 돌려 보기 범위 (라디안). 방위각은 앞(+z)에서 오른쪽(+x)으로 잰다.
 * 0~π/2 안이라 카메라는 늘 방 앞 오른쪽에 있고, 그리지 않은 앞·오른쪽 벽 쪽에서만 본다.
 * 위아래 각도는 π/2보다 작아 바닥 아래로 가지 않는다.
 */
export const ORBIT_LIMITS = {
  minAzimuth: 0.08,
  maxAzimuth: 1.5,
  minPolar: 0.45,
  maxPolar: 1.25,
  /** 처음 자리: "비스듬히" (M3 시안에서 고름) */
  azimuth: 0.78,
  polar: 1.0,
} as const;

export type CameraFit = {
  target: [number, number, number];
  distance: number;
  minDistance: number;
  maxDistance: number;
};

/** 방 전체가 화면에 들어오는 카메라 거리와 당겨 보기 범위 */
export function cameraFit(size: RoomSize, aspect: number): CameraFit {
  const radius = 0.5 * Math.hypot(size.width, size.depth, ROOM_HEIGHT);
  const fit = aspect < 1.2 ? PORTRAIT_FIT : 1;
  const distance = (radius / Math.sin(((CAMERA_FOV / 2) * Math.PI) / 180)) * fit;
  return {
    target: [size.width / 2, TARGET_HEIGHT, size.depth / 2],
    distance,
    minDistance: distance * 0.55,
    maxDistance: distance * 1.35,
  };
}

/** 바라보는 점에서 거리·방위각·위아래 각도만큼 떨어진 카메라 자리 */
export function orbitPosition(
  [x, y, z]: [number, number, number],
  distance: number,
  azimuth: number,
  polar: number,
): [number, number, number] {
  return [
    x + distance * Math.sin(polar) * Math.sin(azimuth),
    y + distance * Math.cos(polar),
    z + distance * Math.sin(polar) * Math.cos(azimuth),
  ];
}
