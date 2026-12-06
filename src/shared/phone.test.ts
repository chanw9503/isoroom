import { describe, expect, it } from 'vitest';

import { normalizePhone } from './phone';

describe('전화번호 정규화', () => {
  it.each([
    '010-1234-5678',
    '01012345678',
    '010 1234 5678',
    '+82 10-1234-5678',
    '+82-10-1234-5678',
    '82 10 1234 5678',
    '(010) 1234.5678',
  ])('%s는 01012345678이 된다', (input) => {
    // 실행 · 확인
    expect(normalizePhone(input)).toBe('01012345678');
  });

  it('가운데가 세 자리인 옛 번호도 받는다 (011-123-4567)', () => {
    // 실행 · 확인
    expect(normalizePhone('011-123-4567')).toBe('0111234567');
  });

  it.each([
    '02-123-4567',
    '010-1234-567',
    '010-abcd-5678',
    '',
    '+1 202 555 0100',
    '010-1234-56789',
  ])('휴대폰이 아닌 번호(%s)는 null이다', (input) => {
    // 실행 · 확인
    expect(normalizePhone(input)).toBeNull();
  });
});
