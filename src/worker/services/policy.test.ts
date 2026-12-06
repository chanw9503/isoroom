import { fixedClock, slotStartAt } from '@shared/time/kst';
import { describe, expect, it } from 'vitest';

import {
  assertBookingWindow,
  assertValidHours,
  occupiedHours,
  paymentDeadlineAt,
  priceOf,
} from './policy';

/** 함수가 던진 AppError의 코드 (안 던지면 null) */
function codeOf(run: () => void): string | null {
  try {
    run();
    return null;
  } catch (error) {
    return (error as { code?: string }).code ?? 'NOT_APP_ERROR';
  }
}

describe('운영 정책', () => {
  describe('입금 기한', () => {
    it('시작이 멀면 신청 + 2시간이다', () => {
      // 준비
      const requestedAt = fixedClock('2026-12-06 10:00').now();
      const startAt = slotStartAt('2026-12-07', 14);

      // 실행 · 확인
      expect(paymentDeadlineAt(requestedAt, startAt)).toBe(fixedClock('2026-12-06 12:00').now());
    });

    it('시작이 가까우면 시작 − 30분이다', () => {
      // 준비
      const requestedAt = fixedClock('2026-12-06 13:00').now();
      const startAt = slotStartAt('2026-12-06', 14);

      // 실행 · 확인
      expect(paymentDeadlineAt(requestedAt, startAt)).toBe(fixedClock('2026-12-06 13:30').now());
    });

    it('두 갈래가 같아지는 지점(시작 2시간 30분 전)에서는 둘이 같은 값이다', () => {
      // 준비
      const requestedAt = fixedClock('2026-12-06 11:30').now();
      const startAt = slotStartAt('2026-12-06', 14);

      // 실행 · 확인
      expect(paymentDeadlineAt(requestedAt, startAt)).toBe(fixedClock('2026-12-06 13:30').now());
    });
  });

  describe('금액', () => {
    it('요금 × 시간이다 (8,000원 × 2시간 = 16,000원)', () => {
      // 실행 · 확인
      expect(priceOf(8000, 2)).toBe(16000);
    });
  });

  describe('신청할 수 있는 시간 모양', () => {
    it('영업시간 안의 이어진 두 시간은 통과한다', () => {
      // 실행 · 확인
      expect(codeOf(() => assertValidHours([14, 15], 'instant'))).toBeNull();
    });

    it('마지막 칸인 21시는 통과한다', () => {
      // 실행 · 확인
      expect(codeOf(() => assertValidHours([21], 'instant'))).toBeNull();
    });

    it.each([[[9]], [[22]], [[21, 22]]])('영업시간 밖 칸(%j)은 VALIDATION이다', (hours) => {
      // 실행 · 확인
      expect(codeOf(() => assertValidHours(hours, 'instant'))).toBe('VALIDATION');
    });

    it('이어지지 않은 시간(14, 16)은 VALIDATION이다', () => {
      // 실행 · 확인
      expect(codeOf(() => assertValidHours([14, 16], 'instant'))).toBe('VALIDATION');
    });

    it('순서가 섞이거나 겹친 시간(15, 14, 14)은 VALIDATION이다', () => {
      // 실행 · 확인
      expect(codeOf(() => assertValidHours([15, 14, 14], 'instant'))).toBe('VALIDATION');
    });

    it('빈 시간 목록은 VALIDATION이다', () => {
      // 실행 · 확인
      expect(codeOf(() => assertValidHours([], 'instant'))).toBe('VALIDATION');
    });

    it('아트홀 1시간은 VALIDATION이다 (최소 2시간)', () => {
      // 실행 · 확인
      expect(codeOf(() => assertValidHours([14], 'inquiry'))).toBe('VALIDATION');
    });

    it('아트홀 2시간은 통과한다', () => {
      // 실행 · 확인
      expect(codeOf(() => assertValidHours([14, 15], 'inquiry'))).toBeNull();
    });
  });

  describe('웹 신청 기간과 마감', () => {
    it('14시 칸을 13:00에 신청하면 된다 (정확히 1시간 전)', () => {
      // 준비
      const clock = fixedClock('2026-12-06 13:00');

      // 실행 · 확인
      expect(codeOf(() => assertBookingWindow('2026-12-06', 14, clock))).toBeNull();
    });

    it('14시 칸을 13:01에 신청하면 BOOKING_CLOSED다', () => {
      // 준비
      const clock = fixedClock('2026-12-06 13:01');

      // 실행 · 확인
      expect(codeOf(() => assertBookingWindow('2026-12-06', 14, clock))).toBe('BOOKING_CLOSED');
    });

    it('어제 날짜는 BOOKING_CLOSED다', () => {
      // 준비
      const clock = fixedClock('2026-12-06 09:00');

      // 실행 · 확인
      expect(codeOf(() => assertBookingWindow('2026-12-05', 21, clock))).toBe('BOOKING_CLOSED');
    });

    it('오늘 + 13일은 된다 (오늘 포함 14일)', () => {
      // 준비
      const clock = fixedClock('2026-12-06 09:00');

      // 실행 · 확인
      expect(codeOf(() => assertBookingWindow('2026-12-19', 10, clock))).toBeNull();
    });

    it('오늘 + 14일은 BOOKING_CLOSED다', () => {
      // 준비
      const clock = fixedClock('2026-12-06 09:00');

      // 실행 · 확인
      expect(codeOf(() => assertBookingWindow('2026-12-20', 10, clock))).toBe('BOOKING_CLOSED');
    });

    it('달력에 없는 날짜(12/32)는 범위 안처럼 보여도 VALIDATION이다', () => {
      // 준비: 글자로 비교하면 12/25 ≤ 12/32 ≤ 1/7 이라 통과해 버리던 경우
      const clock = fixedClock('2026-12-25 09:00');

      // 실행 · 확인
      expect(codeOf(() => assertBookingWindow('2026-12-32', 14, clock))).toBe('VALIDATION');
    });

    it('연말에 본 14일 범위는 다음 해까지 이어진다', () => {
      // 준비
      const clock = fixedClock('2026-12-31 23:30');

      // 실행 · 확인
      expect(codeOf(() => assertBookingWindow('2027-01-13', 10, clock))).toBeNull();
      expect(codeOf(() => assertBookingWindow('2027-01-14', 10, clock))).toBe('BOOKING_CLOSED');
    });
  });

  describe('잡는 시간칸', () => {
    it('연습실은 신청한 시간만 잡는다', () => {
      // 실행 · 확인
      expect(occupiedHours([14, 15], 'instant')).toEqual([
        { hour: 14, isCleanup: false },
        { hour: 15, isCleanup: false },
      ]);
    });

    it('아트홀 14~16시는 16시 정리 칸까지 잡는다', () => {
      // 실행 · 확인
      expect(occupiedHours([14, 15], 'inquiry')).toEqual([
        { hour: 14, isCleanup: false },
        { hour: 15, isCleanup: false },
        { hour: 16, isCleanup: true },
      ]);
    });

    it('아트홀 20~22시는 정리 칸이 영업시간 밖이라 20, 21시만 잡는다', () => {
      // 실행 · 확인
      expect(occupiedHours([20, 21], 'inquiry')).toEqual([
        { hour: 20, isCleanup: false },
        { hour: 21, isCleanup: false },
      ]);
    });
  });
});
