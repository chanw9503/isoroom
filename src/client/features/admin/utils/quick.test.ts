import { describe, expect, it } from 'vitest';

import { fixedClock } from '@shared/time/kst';

import { adminBookingOf, TEST_ROOMS } from '../../../test/msw/handlers';
import { quickDateRange, quickHourCells, quickRooms, takenLabel } from './quick';

// 지금은 12월 7일 (월) 12:20. 내일 피아노 1에 13~15시 전화 확정, 16시 웹 입금 대기
const NOW = fixedClock('2026-12-07 12:20');
const phoneConfirmed = adminBookingOf({
  id: 'phone',
  date: '2026-12-08',
  startHour: 13,
  endHour: 15,
  status: 'confirmed',
  source: 'phone',
  customerName: null,
});
const webPending = adminBookingOf({ id: 'web', date: '2026-12-08', startHour: 16, endHour: 17 });

describe('빠른 입력 시간칸', () => {
  it('찬 칸은 그 칸을 잡은 예약과 함께 "taken"이다', () => {
    // 실행
    const cells = quickHourCells([phoneConfirmed, webPending], 'p1', '2026-12-08', NOW);
    // 확인
    expect(cells.find((c) => c.hour === 13)).toEqual({
      hour: 13,
      state: 'taken',
      booking: phoneConfirmed,
    });
    expect(cells.find((c) => c.hour === 14)?.state).toBe('taken');
    expect(cells.find((c) => c.hour === 16)).toEqual({
      hour: 16,
      state: 'taken',
      booking: webPending,
    });
    expect(cells.find((c) => c.hour === 15)?.state).toBe('free');
  });

  it('다른 방·다른 날짜의 예약은 칸을 채우지 않는다', () => {
    // 준비
    const otherRoom = adminBookingOf({ roomId: 'a', startHour: 19, endHour: 21 });
    const otherDay = adminBookingOf({ date: '2026-12-09', startHour: 19, endHour: 21 });
    // 실행
    const cells = quickHourCells([otherRoom, otherDay], 'p1', '2026-12-08', NOW);
    // 확인
    expect(cells.every((c) => c.state === 'free')).toBe(true);
  });

  it('취소되거나 기한이 지난 예약은 칸을 채우지 않는다 (저장할 때 서버가 정리한다)', () => {
    // 준비
    const cancelled = adminBookingOf({ status: 'cancelled' });
    const expired = adminBookingOf({ status: 'expired' });
    // 실행
    const cells = quickHourCells([cancelled, expired], 'p1', '2026-12-08', NOW);
    // 확인
    expect(cells.every((c) => c.state === 'free')).toBe(true);
  });

  it('오늘은 지금 시각이 든 칸(12시)부터 고를 수 있고, 그 전 칸은 지난 시간이다', () => {
    // 실행
    const cells = quickHourCells([], 'p1', '2026-12-07', NOW);
    // 확인
    expect(cells.slice(0, 3)).toEqual([
      { hour: 10, state: 'past' },
      { hour: 11, state: 'past' },
      { hour: 12, state: 'free' },
    ]);
  });

  it('10시부터 21시까지 12칸이다', () => {
    // 실행
    const cells = quickHourCells([], 'p1', '2026-12-08', NOW);
    // 확인
    expect(cells.map((c) => c.hour)).toEqual([10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21]);
  });
});

describe('빠른 입력 방 목록', () => {
  it('아트홀(문의로 받는 방)은 빼고 연습실만 준다', () => {
    // 실행
    const rooms = quickRooms(TEST_ROOMS);
    // 확인
    expect(rooms.map((r) => r.name)).toEqual(['관현악 A', '피아노 1']);
  });
});

describe('빠른 입력 날짜 범위', () => {
  it('오늘부터 60일째까지 고를 수 있다', () => {
    // 실행
    const range = quickDateRange(NOW);
    // 확인
    expect(range).toEqual({ first: '2026-12-07', last: '2027-02-04' });
  });
});

describe('찬 칸 안내', () => {
  it('시간 범위, 출처, 이름, 상태를 한 줄로 알려 준다', () => {
    // 실행 · 확인
    expect(takenLabel(phoneConfirmed)).toBe('13:00~15:00 이미 있음 · 전화 · 이름 없음 · 확정');
    expect(takenLabel(webPending)).toBe('16:00~17:00 이미 있음 · 웹 · 김하늘 · 입금 대기');
  });
});
