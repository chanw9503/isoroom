import { describe, expect, it } from 'vitest';

import {
  addDays,
  fixedClock,
  isValidKstDate,
  kstDateOf,
  kstTimeOf,
  minutes,
  slotStartAt,
  todayOf,
  weekdayOf,
} from './kst';

describe('한국 시간 계산', () => {
  describe('고정 시계', () => {
    it('한국 시각 문자열을 UTC 밀리초로 바꾼다', () => {
      // 실행
      const clock = fixedClock('2026-12-06 13:00');

      // 확인
      expect(clock.now()).toBe(Date.UTC(2026, 11, 6, 4, 0));
    });

    it('형식이 틀린 시각은 받지 않는다', () => {
      // 실행 · 확인
      expect(() => fixedClock('2026-12-6 13:00')).toThrow('fixedClock');
    });
  });

  describe('시간칸의 시작 순간', () => {
    it('12/6 14시 칸은 UTC 12/6 05:00이다', () => {
      // 실행 · 확인
      expect(slotStartAt('2026-12-06', 14)).toBe(Date.UTC(2026, 11, 6, 5, 0));
    });

    it('1/1 10시 칸은 UTC로 1/1 01:00이다 (해가 바뀌어도 밀리지 않는다)', () => {
      // 실행 · 확인
      expect(slotStartAt('2027-01-01', 10)).toBe(Date.UTC(2027, 0, 1, 1, 0));
    });
  });

  describe('순간의 한국 날짜', () => {
    it('한국 시각 12/31 23:30은 한국 날짜 12/31이다 (UTC로는 같은 날 14:30)', () => {
      // 준비
      const at = fixedClock('2026-12-31 23:30').now();

      // 실행 · 확인
      expect(kstDateOf(at)).toBe('2026-12-31');
    });

    it('한국 시각 1/1 00:10에 본 오늘은 1/1이다 (UTC로는 12/31)', () => {
      // 준비
      const clock = fixedClock('2027-01-01 00:10');

      // 실행 · 확인
      expect(todayOf(clock)).toBe('2027-01-01');
    });
  });

  describe('날짜 더하기', () => {
    it('월말을 넘기면 다음 달이 된다', () => {
      // 실행 · 확인
      expect(addDays('2026-11-30', 1)).toBe('2026-12-01');
    });

    it('연말을 넘기면 다음 해가 된다', () => {
      // 실행 · 확인
      expect(addDays('2026-12-25', 13)).toBe('2027-01-07');
    });

    it('윤년 2월 28일 다음 날은 29일이다', () => {
      // 실행 · 확인
      expect(addDays('2028-02-28', 1)).toBe('2028-02-29');
    });
  });

  describe('달력에 있는 날짜인지', () => {
    it.each(['2026-12-06', '2028-02-29', '2026-12-31'])('%s는 있는 날짜다', (date) => {
      // 실행 · 확인
      expect(isValidKstDate(date)).toBe(true);
    });

    it.each(['2026-12-32', '2026-02-30', '2027-02-29', '2026-13-01', '2026-00-10', '2026-12-6'])(
      '%s는 없는 날짜다',
      (date) => {
        // 실행 · 확인
        expect(isValidKstDate(date)).toBe(false);
      },
    );

    it('없는 날짜로 시간칸 시작 순간을 구하면 에러다 (다음 달로 넘어가지 않는다)', () => {
      // 실행 · 확인
      expect(() => slotStartAt('2026-12-32', 14)).toThrow('날짜');
    });
  });

  describe('요일', () => {
    it('2026-12-06은 일요일(0)이다', () => {
      // 실행 · 확인
      expect(weekdayOf('2026-12-06')).toBe(0);
    });

    it('2027-01-02는 토요일(6)이다 (해가 바뀌어도 맞다)', () => {
      // 실행 · 확인
      expect(weekdayOf('2027-01-02')).toBe(6);
    });
  });

  describe('순간의 한국 시각', () => {
    it('한국 날짜·시·분으로 나눈다', () => {
      // 준비
      const at = fixedClock('2026-12-06 18:05').now();
      // 실행 · 확인
      expect(kstTimeOf(at)).toEqual({ date: '2026-12-06', hour: 18, minute: 5 });
    });

    it('UTC로는 전날이어도 한국 날짜로 나눈다', () => {
      // 준비
      const at = slotStartAt('2026-12-07', 0);
      // 실행 · 확인
      expect(kstTimeOf(at)).toEqual({ date: '2026-12-07', hour: 0, minute: 0 });
    });
  });

  it('분을 밀리초로 바꾼다', () => {
    // 실행 · 확인
    expect(minutes(30)).toBe(1_800_000);
  });
});
