import type { FloorDoor, FloorRoom } from '../types';

/** 곱하기를 먼저 해서 소수 오차를 줄인다 (100 / 3 과 같은 값이 나오게) */
const pct = (value: number, total: number) => (value * 100) / total;

export type MapOrientation = 'landscape' | 'portrait';

/** 지도 안에서 방 칸의 위치와 크기 (지도 너비·높이 대비 %) */
export type MapRect = { id: string; left: number; top: number; width: number; height: number };

/**
 * 방 위치(미터)를 지도 칸으로 바꾼다. PC는 위에서 본 그대로(가로), 폰은 가로·세로를 바꿔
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

  // 세로: 가로·세로를 맞바꾼다(x → 위아래, z → 왼쪽오른쪽). 시안처럼 큰 방이 위, 작은 방이 아래로 간다
  return {
    aspect: floorDepth / floorWidth,
    rects: rooms.map(({ id, layout3d: l }) => ({
      id,
      left: pct(l.z, floorDepth),
      top: pct(l.x, floorWidth),
      width: pct(l.depth, floorDepth),
      height: pct(l.width, floorWidth),
    })),
  };
}

/** 지도 위의 문: 벽 위 시작점(x, y, %)과 벽을 따라간 길이(%). `along`은 벽 방향 */
export type MapDoor = {
  kind: FloorDoor['kind'];
  along: 'horizontal' | 'vertical';
  x: number;
  y: number;
  length: number;
};

/** 문 위치(미터)를 지도 위치로. 방과 같은 규칙으로 폰에서는 가로·세로를 바꾼다. */
export function toMapDoors(
  doors: readonly FloorDoor[],
  floor: { width: number; depth: number },
  orientation: MapOrientation,
): MapDoor[] {
  return doors.map(({ x, z, length, axis, kind }) => {
    if (orientation === 'landscape') {
      return axis === 'x'
        ? {
            kind,
            along: 'horizontal',
            x: pct(x, floor.width),
            y: pct(z, floor.depth),
            length: pct(length, floor.width),
          }
        : {
            kind,
            along: 'vertical',
            x: pct(x, floor.width),
            y: pct(z, floor.depth),
            length: pct(length, floor.depth),
          };
    }
    return axis === 'x'
      ? {
          kind,
          along: 'vertical',
          x: pct(z, floor.depth),
          y: pct(x, floor.width),
          length: pct(length, floor.width),
        }
      : {
          kind,
          along: 'horizontal',
          x: pct(z, floor.depth),
          y: pct(x, floor.width),
          length: pct(length, floor.depth),
        };
  });
}
