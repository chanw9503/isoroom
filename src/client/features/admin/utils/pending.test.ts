import { describe, expect, it } from 'vitest';

import { adminBookingOf } from '../../../test/msw/handlers';
import { filterPending, livePending } from './pending';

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
