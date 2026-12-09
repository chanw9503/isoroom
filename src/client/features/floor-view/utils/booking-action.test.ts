import { describe, expect, it } from 'vitest';

import { bookingAction } from './booking-action';

describe('고른 방의 예약 버튼', () => {
  it('문의로 받는 방은 "대관 문의하기"이고 고른 시간을 넘긴다', () => {
    expect(bookingAction('inquiry', null, 15)).toEqual({
      label: '대관 문의하기',
      short: '문의하기',
      from: 15,
      isPrimary: true,
    });
  });

  it('고른 시간부터 비어 있으면 "15:00부터 예약하기"이고 고른 시간을 넘긴다', () => {
    expect(bookingAction('free', { from: 15, to: 17 }, 15)).toEqual({
      label: '15:00부터 예약하기',
      short: '예약',
      from: 15,
      isPrimary: true,
    });
  });

  it('찬 방은 "다른 시간 고르기"이고 시간을 넘기지 않는다', () => {
    expect(bookingAction('booked', null, 15)).toEqual({
      label: '다른 시간 고르기',
      short: '다른 시간',
      from: undefined,
      isPrimary: false,
    });
  });

  it('빈 방이라도 이어서 빈 시간을 모르면 "다른 시간 고르기"다', () => {
    expect(bookingAction('free', null, 15)).toMatchObject({
      label: '다른 시간 고르기',
      from: undefined,
    });
  });
});
