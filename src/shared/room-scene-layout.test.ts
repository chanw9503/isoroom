import { describe, expect, it } from 'vitest';

import {
  RING_STAND_INSET,
  SEAT_AISLE,
  SEAT_ROW_SPACING,
  SEAT_SPACING,
  expandItems,
} from './room-scene-layout';

describe('방 배치 펼치기', () => {
  it('객석 줄임(seats)은 칸 수 × 줄 수만큼 객석 의자로 펼쳐진다', () => {
    // 실행
    const placed = expandItems([{ kind: 'seats', x: 5, z: 5.6, cols: 10, rows: 4 }]);

    // 확인
    expect(placed).toHaveLength(40);
    expect(placed.every((item) => item.kind === 'seat')).toBe(true);
  });

  it('객석은 같은 간격으로 놓이고 가운데에 통로가 생기며 줄 사이는 정한 거리다', () => {
    // 실행
    const placed = expandItems([{ kind: 'seats', x: 5, z: 5.6, cols: 4, rows: 2 }]);

    // 확인
    const firstRow = placed.filter((item) => item.z === 5.6).map((item) => item.x);
    const gaps = firstRow.slice(1).map((x, i) => Number((x - firstRow[i]!).toFixed(3)));
    expect(gaps).toEqual([SEAT_SPACING, SEAT_SPACING + SEAT_AISLE, SEAT_SPACING]);
    expect(placed.filter((item) => item.z === 5.6 + SEAT_ROW_SPACING)).toHaveLength(4);
  });

  it('객석 블록은 정한 x를 가운데로 좌우 대칭이다', () => {
    // 실행
    const placed = expandItems([{ kind: 'seats', x: 5, z: 1, cols: 6, rows: 1 }]);

    // 확인
    const xs = placed.map((item) => item.x);
    expect((Math.min(...xs) + Math.max(...xs)) / 2).toBeCloseTo(5);
  });

  it('반원 줄임(ring)은 의자와 보면대를 정한 개수만큼 놓는다', () => {
    // 실행
    const placed = expandItems([{ kind: 'ring', x: 3, z: 1.15, count: 6, radius: 1.35 }]);

    // 확인
    expect(placed.filter((item) => item.kind === 'chair')).toHaveLength(6);
    expect(placed.filter((item) => item.kind === 'stand')).toHaveLength(6);
  });

  it('반원의 보면대는 짝인 의자보다 가운데에 정한 거리만큼 가깝다', () => {
    // 실행
    const placed = expandItems([{ kind: 'ring', x: 3, z: 1, count: 4, radius: 1.5 }]);

    // 확인
    const chairs = placed.filter((item) => item.kind === 'chair');
    const stands = placed.filter((item) => item.kind === 'stand');
    chairs.forEach((chair, i) => {
      const stand = stands[i]!;
      const chairDist = Math.hypot(chair.x - 3, (chair.z - 1) / 0.85);
      const standDist = Math.hypot(stand.x - 3, (stand.z - 1) / 0.85);
      expect(chairDist - standDist).toBeCloseTo(RING_STAND_INSET);
    });
  });

  it('배치의 회전은 도(degree)로 받아 라디안으로 바꾼다', () => {
    // 실행
    const [chair] = expandItems([{ kind: 'chair', x: 1, z: 1, rot: 90 }]);

    // 확인
    expect(chair?.rotation).toBeCloseTo(Math.PI / 2);
  });
});
