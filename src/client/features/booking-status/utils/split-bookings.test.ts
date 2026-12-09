import { describe, expect, it } from 'vitest';

import type { BookingStatus } from '@shared/constants/booking-status';
import { fixedClock } from '@shared/time/kst';

import { splitBookings } from './split-bookings';

// 지금은 12/6(일) 13:20
const NOW = fixedClock('2026-12-06 13:20').now();

const booking = (
  code: string,
  date: string,
  startHour: number,
  endHour: number,
  status: BookingStatus = 'confirmed',
) => ({ code, date, startHour, endHour, status }) as const;

describe('splitBookings', () => {
  it('끝나지 않은 예약은 다가오는 예약으로, 가까운 것부터 둔다', () => {
    // 준비
    const later = booking('b', '2026-12-08', 10, 12);
    const sooner = booking('a', '2026-12-06', 13, 15);

    // 실행
    const { upcoming, past } = splitBookings([later, sooner], NOW);

    // 확인
    expect(upcoming.map((b) => b.code)).toEqual(['a', 'b']);
    expect(past).toEqual([]);
  });

  it('끝난 예약과 취소·만료된 예약은 지난 예약으로, 받은 순서 그대로 둔다', () => {
    // 준비: 13시에 끝난 예약, 앞으로의 취소된 예약, 만료된 예약
    const ended = booking('a', '2026-12-06', 12, 13);
    const cancelled = booking('b', '2026-12-09', 10, 11, 'cancelled');
    const expired = booking('c', '2026-12-10', 10, 11, 'expired');

    // 실행
    const { upcoming, past } = splitBookings([cancelled, ended, expired], NOW);

    // 확인
    expect(upcoming).toEqual([]);
    expect(past.map((b) => b.code)).toEqual(['b', 'a', 'c']);
  });

  it('자정에 끝나는 예약(끝 24시)은 그날 안에는 다가오는 예약이다', () => {
    // 준비
    const lateNight = booking('a', '2026-12-06', 22, 24);

    // 실행
    const { upcoming } = splitBookings([lateNight], NOW);

    // 확인
    expect(upcoming.map((b) => b.code)).toEqual(['a']);
  });
});
