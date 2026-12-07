import { describe, expect, it } from 'vitest';

import { TAP_SLOP_PX, isTap } from './tap';

describe('누름 판정', () => {
  it('거의 움직이지 않은 손가락은 누름이다', () => {
    // 실행 · 확인
    expect(isTap({ x: 10, y: 10 }, { x: 13, y: 14 })).toBe(true);
  });

  it('8px 넘게 움직인 손가락은 누름이 아니다', () => {
    // 실행 · 확인
    expect(TAP_SLOP_PX).toBe(8);
    expect(isTap({ x: 10, y: 10 }, { x: 10, y: 19 })).toBe(false);
  });

  it('정확히 8px 움직인 손가락은 아직 누름이다', () => {
    // 실행 · 확인
    expect(isTap({ x: 0, y: 0 }, { x: 8, y: 0 })).toBe(true);
  });
});
