import { describe, expect, it } from 'vitest';

import { adminBookingOf } from '../../../test/msw/handlers';
import { bookingsByCell, weekDates, weekStartOf } from './week';

describe('사장님 주간 표', () => {
  describe('주의 시작', () => {
    it('월요일이면 그날, 일요일이면 앞 월요일이 주의 시작이다', () => {
      // 확인: 12/7은 월요일, 12/13은 일요일
      expect(weekStartOf('2026-12-07')).toBe('2026-12-07');
      expect(weekStartOf('2026-12-13')).toBe('2026-12-07');
      expect(weekStartOf('2026-12-10')).toBe('2026-12-07');
    });

    it('주가 달을 넘어가도 이어진 7일을 준다', () => {
      // 확인
      expect(weekDates('2026-12-28')).toEqual([
        '2026-12-28',
        '2026-12-29',
        '2026-12-30',
        '2026-12-31',
        '2027-01-01',
        '2027-01-02',
        '2027-01-03',
      ]);
    });
  });

  describe('칸 배치', () => {
    it('예약을 방·날짜 칸에 시작 시각순으로 넣는다', () => {
      // 준비
      const late = adminBookingOf({ id: 'late', startHour: 19 });
      const early = adminBookingOf({ id: 'early', startHour: 10 });
      const otherDay = adminBookingOf({ id: 'other', date: '2026-12-08' });

      // 실행
      const cells = bookingsByCell([late, otherDay, early]);

      // 확인
      expect(cells.get('p1|2026-12-07')?.map((b) => b.id)).toEqual(['early', 'late']);
      expect(cells.get('p1|2026-12-08')?.map((b) => b.id)).toEqual(['other']);
      expect(cells.get('a|2026-12-07')).toBeUndefined();
    });

    it('취소·만료된 예약은 칸에 넣지 않는다 (그 시간은 비어 있다)', () => {
      // 준비
      const cancelled = adminBookingOf({ id: 'c', status: 'cancelled' });
      const expired = adminBookingOf({ id: 'e', status: 'expired' });

      // 실행
      const cells = bookingsByCell([cancelled, expired]);

      // 확인
      expect(cells.size).toBe(0);
    });
  });
});
