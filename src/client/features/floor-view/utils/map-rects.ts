import type { FloorRoom } from '../types';

/** 곱하기를 먼저 해서 소수 오차를 줄인다 (100 / 3 과 같은 값이 나오게) */
const pct = (value: number, total: number) => (value * 100) / total;

export type MapOrientation = 'landscape' | 'portrait';

/** 지도 안에서 방 칸의 위치와 크기 (지도 너비·높이 대비 %) */
export type MapRect = { id: string; left: number; top: number; width: number; height: number };

/**
 * 방 위치(미터)를 지도 칸으로 바꾼다. PC는 위에서 본 그대로(가로), 폰은 시계 방향으로 90도 돌려
 * 세로로 길게 놓는다. `aspect`는 지도의 너비 ÷ 높이.
 */
export function toMapRects(
  rooms: readonly FloorRoom[],
  orientation: MapOrientation,
): { rects: MapRect[]; aspect: number } {
  const floorWidth = Math.max(...rooms.map((r) => r.layout3d.x + r.layout3d.width));
  const floorDepth = Math.max(...rooms.map((r) => r.layout3d.z + r.layout3d.depth));

  if (orientation === 'landscape') {
    return {
      aspect: floorWidth / floorDepth,
      rects: rooms.map(({ id, layout3d: l }) => ({
        id,
        left: pct(l.x, floorWidth),
        top: pct(l.z, floorDepth),
        width: pct(l.width, floorWidth),
        height: pct(l.depth, floorDepth),
      })),
    };
  }

  // 시계 방향 90도: 위쪽(z=0)이 오른쪽으로, 왼쪽(x=0)이 위로 간다
  return {
    aspect: floorDepth / floorWidth,
    rects: rooms.map(({ id, layout3d: l }) => ({
      id,
      left: pct(floorDepth - l.z - l.depth, floorDepth),
      top: pct(l.x, floorWidth),
      width: pct(l.depth, floorDepth),
      height: pct(l.width, floorWidth),
    })),
  };
}
