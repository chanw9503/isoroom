import { describe, expect, it } from 'vitest';

import { fixedClock, minutes, slotStartAt } from '@shared/time/kst';

import { adminBookingOf } from '../../../test/msw/handlers';
import { deadlineLeft, filterPending, livePending } from './pending';

const sky = adminBookingOf({
  id: 'a',
  customerName: '김하늘',
  payerName: '김하늘1234',
  phone: '01023451234',
});
const doyun = adminBookingOf({
  id: 'b',
  customerName: '이도윤',
  payerName: '이도윤5521',
  phone: '01099995521',
});
const noName = adminBookingOf({ id: 'c', customerName: null, payerName: null, phone: null });

describe('입금 대기 검색', () => {
  it('검색어가 비었거나 공백뿐이면 모두 보여준다', () => {
    // 실행 · 확인
    expect(filterPending([sky, doyun], '')).toEqual([sky, doyun]);
    expect(filterPending([sky, doyun], '   ')).toEqual([sky, doyun]);
  });

  it('이름 일부로 거른다 (예약자 이름이나 보낼 때 이름)', () => {
    // 실행 · 확인
    expect(filterPending([sky, doyun, noName], '하늘')).toEqual([sky]);
    expect(filterPending([sky, doyun, noName], '도윤55')).toEqual([doyun]);
  });

  it('연락처 끝 4자리로 거르고, 하이픈을 넣어도 된다', () => {
    // 실행 · 확인
    expect(filterPending([sky, doyun, noName], '5521')).toEqual([doyun]);
    expect(filterPending([sky, doyun, noName], '-1234')).toEqual([sky]);
  });

  it('맞는 건이 없으면 빈 목록이다', () => {
    // 실행 · 확인
    expect(filterPending([sky, doyun], '박서연')).toEqual([]);
  });
});

describe('기한 전 입금 대기', () => {
  it('기한이 지금이거나 지난 건은 뺀다 (서버의 입금 확인 조건과 같게)', () => {
    // 준비
    const soon = adminBookingOf({ id: 'soon', depositDeadlineAt: 1_000 });
    const now = adminBookingOf({ id: 'now', depositDeadlineAt: 900 });
    const past = adminBookingOf({ id: 'past', depositDeadlineAt: 800 });

    // 실행 · 확인
    expect(livePending([soon, now, past], 900).map((b) => b.id)).toEqual(['soon']);
  });
});

describe('남은 시간 표시', () => {
  // 지금은 12월 7일 (월) 14:20
  const clock = fixedClock('2026-12-07 14:20');
  const at = (date: string, hour: number, minute: number) =>
    slotStartAt(date, hour) + minutes(minute);

  it('35분 남았으면 "35분 남음 · 14:55까지"이고 급하다', () => {
    // 실행
    const left = deadlineLeft(clock, at('2026-12-07', 14, 55));
    // 확인
    expect(left).toEqual({ label: '35분 남음 · 14:55까지', isUrgent: true });
  });

  it('95분 남았으면 "1시간 35분 남음 · 15:55까지"이고 급하지 않다', () => {
    // 실행
    const left = deadlineLeft(clock, at('2026-12-07', 15, 55));
    // 확인
    expect(left).toEqual({ label: '1시간 35분 남음 · 15:55까지', isUrgent: false });
  });

  it('딱 40분 남았으면 급하다', () => {
    // 실행
    const left = deadlineLeft(clock, at('2026-12-07', 15, 0));
    // 확인
    expect(left?.isUrgent).toBe(true);
  });

  it('6시간보다 많이 남았으면 기한만 보인다 ("내일 10:00까지")', () => {
    // 실행
    const left = deadlineLeft(clock, at('2026-12-08', 10, 0));
    // 확인
    expect(left).toEqual({ label: '내일 10:00까지', isUrgent: false });
  });

  it('딱 6시간 남았으면 아직 남은 시간과 기한을 같이 보인다', () => {
    // 실행
    const left = deadlineLeft(clock, at('2026-12-07', 20, 20));
    // 확인
    expect(left).toEqual({ label: '6시간 남음 · 20:20까지', isUrgent: false });
  });

  it('기한이 자정을 넘으면 "내일"을 남긴다 ("1시간 30분 남음 · 내일 01:00까지")', () => {
    // 준비: 밤 23:30
    const night = fixedClock('2026-12-07 23:30');
    // 실행
    const left = deadlineLeft(night, slotStartAt('2026-12-08', 1));
    // 확인
    expect(left).toEqual({ label: '1시간 30분 남음 · 내일 01:00까지', isUrgent: false });
  });

  it('기한이 지났으면 null이다', () => {
    // 실행
    const left = deadlineLeft(clock, at('2026-12-07', 14, 0));
    // 확인
    expect(left).toBeNull();
  });
});
