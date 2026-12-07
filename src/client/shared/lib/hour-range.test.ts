import { describe, expect, it } from 'vitest';

import { nextRange } from './hour-range';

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
