import { describe, expect, it } from 'vitest';

import type { FloorRoom } from '../types';
import { toMapRects } from './map-rects';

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
  };
}

// 샘플 스튜디오와 같은 배치 (가로 20m × 세로 12m)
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
