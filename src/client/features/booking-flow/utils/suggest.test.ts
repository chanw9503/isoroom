import { describe, expect, it } from 'vitest';

import type { Availability } from '@shared/schemas/availability';

import { freeRoomsAt, nearbyRanges } from './suggest';

describe('가까운 빈 시간', () => {
  it('같은 길이로 앞뒤에서 가까운 순서로 최대 3개 고른다', () => {
    // 준비
    const open = new Set([10, 11, 12, 15, 17, 18, 21]);
    // 실행
    const ranges = nearbyRanges(open, { from: 19, to: 21 });
    // 확인
    expect(ranges).toEqual([
      { from: 17, to: 19 },
      { from: 11, to: 13 },
      { from: 10, to: 12 },
    ]);
  });

  it('거리가 같으면 이른 시간이 먼저다', () => {
    // 준비
    const open = new Set([18, 20]);
    // 실행 · 확인
    expect(nearbyRanges(open, { from: 19, to: 20 })).toEqual([
      { from: 18, to: 19 },
      { from: 20, to: 21 },
    ]);
  });

  it('원래 고른 시간과 사이에 찬 칸이 있는 범위는 고르지 않는다', () => {
    // 준비
    const open = new Set([19, 20, 15, 17]);
    // 실행 · 확인
    expect(nearbyRanges(open, { from: 19, to: 21 })).toEqual([]);
  });
});

describe('같은 시간의 다른 빈 방', () => {
  const day: Availability = {
    date: '2026-12-07',
    rooms: [
      {
        roomId: 'p1',
        hours: [
          { hour: 19, state: 'pending' },
          { hour: 20, state: 'free' },
        ],
      },
      {
        roomId: 'p2',
        hours: [
          { hour: 19, state: 'free' },
          { hour: 20, state: 'free' },
        ],
      },
      {
        roomId: 'p3',
        hours: [
          { hour: 19, state: 'free' },
          { hour: 20, state: 'booked' },
        ],
      },
      {
        roomId: 'hall',
        hours: [
          { hour: 19, state: 'free' },
          { hour: 20, state: 'free' },
        ],
      },
    ],
  };
  const rooms = [
    { id: 'p1', bookingMode: 'instant' as const },
    { id: 'p2', bookingMode: 'instant' as const },
    { id: 'p3', bookingMode: 'instant' as const },
    { id: 'hall', bookingMode: 'inquiry' as const },
  ];

  it('고른 시간이 모두 빈 연습실만 고르고 원래 방은 뺀다', () => {
    // 실행
    const free = freeRoomsAt(day, rooms, { from: 19, to: 21 }, 'p1');
    // 확인
    expect(free.map((room) => room.id)).toEqual(['p2']);
  });
});
