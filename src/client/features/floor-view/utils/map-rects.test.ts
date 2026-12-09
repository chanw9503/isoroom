import { describe, expect, it } from 'vitest';

import type { FloorRoom } from '../types';
import { toMapDoors, toMapRects } from './map-rects';

function makeRoom(id: string, x: number, z: number, width: number, depth: number): FloorRoom {
  return {
    id,
    name: id,
    kind: 'practice',
    bookingMode: 'instant',
    capacity: 2,
    hourlyRate: 8000,
    equipment: [],
    layout3d: { x, z, width, depth },
    coverPhoto: null,
  };
}

// 리앙 스튜디오와 같은 배치 (가로 20m × 세로 12m)
const rooms = [
  makeRoom('hall', 0, 0, 10, 12),
  makeRoom('a', 10, 0, 5, 4),
  makeRoom('b', 15, 0, 5, 4),
  makeRoom('p1', 10, 4, 3, 3),
  makeRoom('p2', 13, 4, 3, 3),
  makeRoom('g', 16, 4, 4, 4),
];

function overlaps(r1: ReturnType<typeof toMapRects>['rects'][number], r2: typeof r1) {
  const eps = 1e-9;
  return (
    r1.left + r1.width > r2.left + eps &&
    r2.left + r2.width > r1.left + eps &&
    r1.top + r1.height > r2.top + eps &&
    r2.top + r2.height > r1.top + eps
  );
}

describe('방 위치를 지도 칸으로', () => {
  it('PC(가로)는 층 크기 대비 비율로 놓는다', () => {
    const { rects, aspect } = toMapRects(rooms, 'landscape');
    expect(aspect).toBeCloseTo(20 / 12);
    expect(rects.find((r) => r.id === 'a')).toEqual({
      id: 'a',
      left: 50,
      top: 0,
      width: 25,
      height: 100 / 3,
    });
  });

  it('폰(세로)은 90도 돌려 세로로 길게 놓는다', () => {
    const { aspect } = toMapRects(rooms, 'portrait');
    expect(aspect).toBeCloseTo(12 / 20);
  });

  it.each(['landscape', 'portrait'] as const)(
    '%s에서 방이 서로 겹치지 않고 지도 안에 있다',
    (orientation) => {
      const { rects } = toMapRects(rooms, orientation);
      for (const r of rects) {
        expect(r.left).toBeGreaterThanOrEqual(0);
        expect(r.top).toBeGreaterThanOrEqual(0);
        expect(r.left + r.width).toBeLessThanOrEqual(100 + 1e-9);
        expect(r.top + r.height).toBeLessThanOrEqual(100 + 1e-9);
      }
      for (let i = 0; i < rects.length; i++)
        for (let j = i + 1; j < rects.length; j++)
          expect(overlaps(rects[i]!, rects[j]!)).toBe(false);
    },
  );
});

describe('문과 입구를 지도 위치로', () => {
  const floor = { width: 20, depth: 12 };
  // 가로 벽(z=4) 위 x 12~13의 문, 세로 벽(x=20) 위 z 8~11의 입구
  const doors = [
    { x: 12, z: 4, length: 1, axis: 'x' as const, kind: 'room' as const },
    { x: 20, z: 8, length: 3, axis: 'z' as const, kind: 'entrance' as const },
  ];

  it('PC(가로)는 벽을 따라 같은 방향으로 놓는다', () => {
    const [door, entrance] = toMapDoors(doors, floor, 'landscape');
    expect(door).toEqual({ kind: 'room', along: 'horizontal', x: 60, y: 100 / 3, length: 5 });
    expect(entrance).toEqual({
      kind: 'entrance',
      along: 'vertical',
      x: 100,
      y: 200 / 3,
      length: 25,
    });
  });

  it('폰(세로)은 방과 똑같이 가로·세로를 바꾼다', () => {
    const [door, entrance] = toMapDoors(doors, floor, 'portrait');
    expect(door).toEqual({ kind: 'room', along: 'vertical', x: 100 / 3, y: 60, length: 5 });
    expect(entrance).toEqual({
      kind: 'entrance',
      along: 'horizontal',
      x: 200 / 3,
      y: 100,
      length: 25,
    });
  });
});
