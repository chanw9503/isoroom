import { describe, expect, it } from 'vitest';

import type { RoomSummary } from '@shared/schemas/room';

import { priceFrom } from './price-from';

function makeRoom(over: Partial<RoomSummary>): RoomSummary {
  return {
    id: 'r',
    name: '방',
    kind: 'practice',
    bookingMode: 'instant',
    capacity: 2,
    hourlyRate: 10000,
    equipment: [],
    layout3d: { x: 0, z: 0, width: 3, depth: 3 },
    coverPhoto: null,
    ...over,
  };
}

describe('최저 가격 (표시용)', () => {
  it('연습실 요금 중 가장 싼 값을 돌려준다', () => {
    // 준비
    const rooms = [makeRoom({ hourlyRate: 12000 }), makeRoom({ hourlyRate: 8000 })];
    // 실행
    const price = priceFrom(rooms);
    // 확인
    expect(price).toBe(8000);
  });

  it('아트홀(문의 후 예약) 요금은 최저 가격에 넣지 않는다', () => {
    const rooms = [
      makeRoom({ hourlyRate: 12000 }),
      makeRoom({ kind: 'hall', bookingMode: 'inquiry', hourlyRate: 5000 }),
    ];
    const price = priceFrom(rooms);
    expect(price).toBe(12000);
  });

  it('연습실이 없으면 최저 가격을 돌려주지 않는다', () => {
    const rooms = [makeRoom({ kind: 'hall', bookingMode: 'inquiry', hourlyRate: 50000 })];
    const price = priceFrom(rooms);
    expect(price).toBeNull();
  });
});
