import { describe, expect, it } from 'vitest';

import type { Availability, SlotState } from '@shared/schemas/availability';

import { freeRunFrom } from './free-run';

function dayWith(states: Record<number, SlotState>): Availability {
  return {
    date: '2026-12-06',
    rooms: [
      {
        roomId: 'p1',
        hours: Array.from({ length: 12 }, (_, i) => ({
          hour: 10 + i,
          state: states[10 + i] ?? 'free',
        })),
      },
    ],
  };
}

describe('고른 시간부터 이어서 빈 시간', () => {
  it('고른 시간부터 찬 칸 직전까지를 준다', () => {
    // 준비
    const day = dayWith({ 21: 'booked' });
    // 실행·확인
    expect(freeRunFrom(day, 'p1', 18)).toEqual({ from: 18, to: 21 });
  });

  it('끝까지 비어 있으면 문 닫는 시각(22시)까지 준다', () => {
    // 실행·확인
    expect(freeRunFrom(dayWith({}), 'p1', 19)).toEqual({ from: 19, to: 22 });
  });

  it('고른 시간이 차 있거나 입금 대기면 null', () => {
    // 실행·확인
    expect(freeRunFrom(dayWith({ 19: 'booked' }), 'p1', 19)).toBeNull();
    expect(freeRunFrom(dayWith({ 19: 'pending' }), 'p1', 19)).toBeNull();
  });

  it('시간표에 없는 방이면 null', () => {
    // 실행·확인
    expect(freeRunFrom(dayWith({}), 'nope', 19)).toBeNull();
  });
});
