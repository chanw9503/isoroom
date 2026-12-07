import { describe, expect, it } from 'vitest';

import { fixedClock } from '@shared/time/kst';

import { meetsMinHours, parseRangeSearch } from './range';

describe('주소의 시간 범위 읽기', () => {
  const clock = fixedClock('2026-12-06 13:20');

  it('고를 수 있는 날짜와 시간이면 그대로 읽는다', () => {
    const range = parseRangeSearch({ date: '2026-12-07', from: 19, to: 21 }, clock);
    expect(range).toEqual({ from: 19, to: 21 });
  });

  it('from만 있으면 1시간으로 읽는다 (층 지도에서 넘어온 hour와 같음)', () => {
    const range = parseRangeSearch({ date: '2026-12-07', from: 19 }, clock);
    expect(range).toEqual({ from: 19, to: 20 });
  });

  it('신청 마감(시작 60분 전)이 지난 시간이면 고르지 않은 상태로 연다', () => {
    const range = parseRangeSearch({ date: '2026-12-06', from: 14, to: 15 }, clock);
    expect(range).toBeNull();
  });

  it('영업시간 밖이면 고르지 않은 상태로 연다', () => {
    expect(parseRangeSearch({ date: '2026-12-07', from: 9, to: 11 }, clock)).toBeNull();
    expect(parseRangeSearch({ date: '2026-12-07', from: 21, to: 23 }, clock)).toBeNull();
  });

  it('14일 밖 날짜면 고르지 않은 상태로 연다', () => {
    const range = parseRangeSearch({ date: '2026-12-20', from: 19, to: 20 }, clock);
    expect(range).toBeNull();
  });

  it('끝이 시작보다 앞이거나 같으면 고르지 않은 상태로 연다', () => {
    const range = parseRangeSearch({ date: '2026-12-07', from: 19, to: 19 }, clock);
    expect(range).toBeNull();
  });
});

describe('최소 이용시간', () => {
  it('연습실은 1시간이면 된다', () => {
    expect(meetsMinHours({ from: 19, to: 20 }, 'instant')).toBe(true);
  });

  it('아트홀은 2시간보다 짧으면 안 된다', () => {
    expect(meetsMinHours({ from: 19, to: 20 }, 'inquiry')).toBe(false);
    expect(meetsMinHours({ from: 19, to: 21 }, 'inquiry')).toBe(true);
  });
});
