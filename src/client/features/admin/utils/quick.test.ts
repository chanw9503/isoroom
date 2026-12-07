import { describe, expect, it } from 'vitest';

import { fixedClock } from '@shared/time/kst';

import { adminBookingOf, TEST_ROOMS } from '../../../test/msw/handlers';
import { quickDateRange, quickRooms, takenLabel } from './quick';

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
