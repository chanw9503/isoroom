import { describe, expect, it } from 'vitest';

import { adminBookingOf } from '../../../test/msw/handlers';
import { weekCell, weekCellLabel, weekDates, weekDaySummary } from './week';

describe('사장님 주 보기', () => {
  it('보는 날부터 이어진 7일을 준다 (달을 넘어가도)', () => {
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

  it('그 방 그날의 12시간을 확정·입금 대기·빈 칸으로 나눈다 (취소·만료와 다른 방·다른 날은 빈 칸)', () => {
    // 준비: 피아노 1, 12/7. 10~12 확정, 19~21 입금 대기
    const bookings = [
      adminBookingOf({ id: 'c', status: 'confirmed', startHour: 10, endHour: 12 }),
      adminBookingOf({ id: 'p', status: 'pending_payment', startHour: 19, endHour: 21 }),
      adminBookingOf({ id: 'x', status: 'cancelled', startHour: 14, endHour: 15 }),
      adminBookingOf({ id: 'e', status: 'expired', startHour: 15, endHour: 16 }),
      adminBookingOf({ id: 'o', roomId: 'a', status: 'confirmed', startHour: 12, endHour: 13 }),
      adminBookingOf({ id: 'd', date: '2026-12-08', status: 'confirmed', startHour: 16 }),
    ];

    // 실행
    const { strip } = weekCell(bookings, 'p1', '2026-12-07');

    // 확인: 10시부터 21시까지 12칸
    expect(strip).toEqual([
      'busy', // 10
      'busy', // 11
      'free', // 12
      'free', // 13
      'free', // 14 취소
      'free', // 15 만료
      'free', // 16
      'free', // 17
      'free', // 18
      'held', // 19
      'held', // 20
      'free', // 21
    ]);
  });

  it('"N건 · N시간 · 대기 N"으로 센다', () => {
    // 준비
    const bookings = [
      adminBookingOf({ id: 'c', status: 'confirmed', startHour: 10, endHour: 12 }),
      adminBookingOf({ id: 'p', status: 'pending_payment', startHour: 19, endHour: 21 }),
    ];

    // 실행
    const cell = weekCell(bookings, 'p1', '2026-12-07');

    // 확인
    expect(cell).toMatchObject({ count: 2, hours: 4, pending: 1 });
    expect(weekCellLabel(cell)).toBe('2건 · 4시간 · 대기 1');
  });

  it('끝이 21시까지인 예약은 마지막 칸(21시)을 비운다', () => {
    // 준비
    const booking = adminBookingOf({ status: 'confirmed', startHour: 20, endHour: 21 });

    // 실행
    const { strip } = weekCell([booking], 'p1', '2026-12-07');

    // 확인
    expect(strip.slice(-2)).toEqual(['busy', 'free']);
  });

  it('문의로 받는 방은 예약이 없으면 "문의로 받음"이다 (예약이 있으면 똑같이 센다)', () => {
    // 준비
    const approved = adminBookingOf({ status: 'confirmed', startHour: 10, endHour: 12 });

    // 실행 · 확인
    expect(weekCellLabel(weekCell([], 'p1', '2026-12-07'), { isInquiry: true })).toBe(
      '문의로 받음',
    );
    expect(weekCellLabel(weekCell([approved], 'p1', '2026-12-07'), { isInquiry: true })).toBe(
      '1건 · 2시간',
    );
  });

  it('입금 대기가 없으면 "N건 · N시간", 예약이 없으면 "비어 있음"이다', () => {
    // 준비
    const confirmed = adminBookingOf({ status: 'confirmed', startHour: 10, endHour: 11 });

    // 실행 · 확인
    expect(weekCellLabel(weekCell([confirmed], 'p1', '2026-12-07'))).toBe('1건 · 1시간');
    expect(weekCellLabel(weekCell([], 'p1', '2026-12-07'))).toBe('비어 있음');
  });
});

describe('폰 주 보기의 하루 요약', () => {
  const rooms = [
    { id: 'a', name: '관현악 A' },
    { id: 'p1', name: '피아노 1' },
  ];

  it('그날 모든 방의 건수·시간·입금 대기 수와 방 순서대로 방별 건수를 센다', () => {
    // 준비
    const bookings = [
      adminBookingOf({ roomId: 'p1', startHour: 19, endHour: 21, status: 'pending_payment' }),
      adminBookingOf({ id: 'x2', roomId: 'a', startHour: 10, endHour: 12, status: 'confirmed' }),
      adminBookingOf({ id: 'x3', roomId: 'p1', startHour: 13, endHour: 14, status: 'confirmed' }),
    ];

    // 실행
    const summary = weekDaySummary(bookings, rooms, '2026-12-07');

    // 확인
    expect(summary).toEqual({
      count: 3,
      hours: 5,
      pending: 1,
      byRoom: [
        { name: '관현악 A', count: 1 },
        { name: '피아노 1', count: 2 },
      ],
    });
  });

  it('취소·기한 지남과 다른 날 예약은 세지 않는다', () => {
    // 준비
    const bookings = [
      adminBookingOf({ status: 'cancelled' }),
      adminBookingOf({ id: 'x2', status: 'expired' }),
      adminBookingOf({ id: 'x3', date: '2026-12-08', status: 'confirmed' }),
    ];

    // 실행
    const summary = weekDaySummary(bookings, rooms, '2026-12-07');

    // 확인
    expect(summary).toEqual({ count: 0, hours: 0, pending: 0, byRoom: [] });
  });
});
