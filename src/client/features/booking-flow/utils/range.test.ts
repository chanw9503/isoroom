import { describe, expect, it } from 'vitest';

import { fixedClock } from '@shared/time/kst';

import { meetsMinHours, nextRange, parseRangeSearch } from './range';

// 10~21시 칸 중 13·14시(예약됨)와 16시(예약 중)가 찬 하루
const OPEN = new Set([10, 11, 12, 15, 17, 18, 19, 20, 21]);

describe('시간 범위 고르기', () => {
  describe('아무것도 고르지 않았을 때', () => {
    it('시작 칸을 누르면 1시간이 골라진다', () => {
      // 실행
      const result = nextRange(null, 19, OPEN);
      // 확인
      expect(result).toEqual({ range: { from: 19, to: 20 }, blocked: false });
    });

    it('찬 칸을 누르면 아무것도 골라지지 않는다', () => {
      const result = nextRange(null, 13, OPEN);
      expect(result).toEqual({ range: null, blocked: false });
    });
  });

  describe('시작만 고른 상태에서', () => {
    it('이어지는 칸을 누르면 그 칸 끝까지 늘어난다', () => {
      const result = nextRange({ from: 19, to: 20 }, 21, OPEN);
      expect(result).toEqual({ range: { from: 19, to: 22 }, blocked: false });
    });

    it('사이에 찬 칸이 있으면 그 칸을 넘어 늘릴 수 없다', () => {
      const result = nextRange({ from: 11, to: 12 }, 15, OPEN);
      expect(result).toEqual({ range: { from: 11, to: 12 }, blocked: true });
    });

    it('시작보다 앞 칸을 누르면 그 칸이 새 시작이 된다', () => {
      const result = nextRange({ from: 19, to: 20 }, 17, OPEN);
      expect(result).toEqual({ range: { from: 17, to: 18 }, blocked: false });
    });
  });

  describe('범위를 다 고른 상태에서', () => {
    it('고른 칸을 다시 누르면 처음부터 고른다', () => {
      const result = nextRange({ from: 19, to: 21 }, 20, OPEN);
      expect(result).toEqual({ range: null, blocked: false });
    });

    it('시작만 고른 칸을 다시 눌러도 처음부터 고른다', () => {
      const result = nextRange({ from: 19, to: 20 }, 19, OPEN);
      expect(result).toEqual({ range: null, blocked: false });
    });

    it('범위 밖 칸을 누르면 그 칸이 새 시작이 된다', () => {
      const result = nextRange({ from: 17, to: 19 }, 21, OPEN);
      expect(result).toEqual({ range: { from: 21, to: 22 }, blocked: false });
    });
  });
});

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
