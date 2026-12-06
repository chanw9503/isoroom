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

  it('이름이 3자보다 길면 앞 3자만 쓴다 (은행 표시 칸 7자 안, ADR 0027)', () => {
    // 실행 · 확인
    expect(payerName('남궁민수', '58201234')).toBe('남궁민1234');
    expect(payerName('Alexander', '58201234')).toBe('Ale1234');
  });

  it('이름이 3자보다 짧으면 있는 만큼 쓴다', () => {
    // 실행 · 확인
    expect(payerName('김수', '58201234')).toBe('김수1234');
  });

  it('빈칸을 뺀 뒤에 앞 3자를 센다', () => {
    // 실행 · 확인
    expect(payerName('남 궁 민수', '58201234')).toBe('남궁민1234');
  });

  it('풀어쓴 한글(NFD)로 와도 글자 3자로 센다', () => {
    // 실행 · 확인
    expect(payerName('홍길동'.normalize('NFD'), '58201234')).toBe('홍길동1234');
  });
});
