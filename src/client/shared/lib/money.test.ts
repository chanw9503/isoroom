import { describe, expect, it } from 'vitest';

import { formatWon } from './money';

describe('금액 표기', () => {
  it('세 자리마다 쉼표를 찍고 "원"을 붙인다', () => {
    expect(formatWon(24000)).toBe('24,000원');
    expect(formatWon(1200000)).toBe('1,200,000원');
    expect(formatWon(500)).toBe('500원');
  });
});
