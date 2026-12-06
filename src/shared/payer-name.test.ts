import { describe, expect, it } from 'vitest';

import { payerName } from './payer-name';

describe('입금자명', () => {
  it('이름 + 예약번호 뒤 4자리다', () => {
    // 실행 · 확인
    expect(payerName('홍길동', '58201234')).toBe('홍길동1234');
  });

  it('이름의 앞뒤·가운데 빈칸은 뺀다', () => {
    // 실행 · 확인
    expect(payerName(' 홍 길동 ', '58201234')).toBe('홍길동1234');
  });
});
