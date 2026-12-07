import { describe, expect, it } from 'vitest';

import { fixedClock } from '@shared/time/kst';

import { bookableDates, isHourPast } from './booking-window';

describe('고를 수 있는 날짜', () => {
  it('오늘 포함 14일이다', () => {
    const dates = bookableDates(fixedClock('2026-12-06 13:00'));
    expect(dates).toHaveLength(14);
    expect(dates[0]).toBe('2026-12-06');
    expect(dates[13]).toBe('2026-12-19');
  });

  it('월말과 연말을 넘어가도 이어진다', () => {
    const dates = bookableDates(fixedClock('2026-12-25 13:00'));
    expect(dates[6]).toBe('2026-12-31');
    expect(dates[7]).toBe('2027-01-01');
    expect(dates[13]).toBe('2027-01-07');
  });
});

describe('지난 시간', () => {
  it('시작 60분 전이 지난 칸은 지난 시간이다', () => {
    const clock = fixedClock('2026-12-06 13:20');
    expect(isHourPast(clock, { date: '2026-12-06', hour: 14 })).toBe(true);
    expect(isHourPast(clock, { date: '2026-12-06', hour: 15 })).toBe(false);
  });

  it('내일 칸은 지난 시간이 아니다', () => {
    const clock = fixedClock('2026-12-06 23:30');
    expect(isHourPast(clock, { date: '2026-12-07', hour: 10 })).toBe(false);
  });
});
