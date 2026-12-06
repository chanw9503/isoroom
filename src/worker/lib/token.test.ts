import { describe, expect, it } from 'vitest';

import { bookingToken, hashToken, newToken, tokenMatches } from './token';

describe('확인 토큰', () => {
  it('새 토큰은 매번 다르고 128비트 이상이다 (base64url 22자 이상)', () => {
    // 실행
    const a = newToken();
    const b = newToken();

    // 확인
    expect(a).not.toBe(b);
    expect(a).toMatch(/^[A-Za-z0-9_-]{22,}$/);
  });

  it('예약 토큰은 같은 비밀값·예약이면 늘 같고, 예약이나 비밀값이 다르면 다르다', async () => {
    // 실행
    const a = await bookingToken('secret-1', 'booking-a');
    const again = await bookingToken('secret-1', 'booking-a');
    const otherBooking = await bookingToken('secret-1', 'booking-b');
    const otherSecret = await bookingToken('secret-2', 'booking-a');

    // 확인
    expect(again).toBe(a);
    expect(otherBooking).not.toBe(a);
    expect(otherSecret).not.toBe(a);
    expect(a).toMatch(/^[A-Za-z0-9_-]{43}$/);
  });

  it('해시는 토큰 원문과 다르고, 같은 토큰이면 같은 해시다', async () => {
    // 준비
    const token = newToken();

    // 실행
    const first = await hashToken(token);
    const second = await hashToken(token);

    // 확인
    expect(first).not.toContain(token);
    expect(first).toBe(second);
  });

  it('맞는 토큰만 해시와 일치한다', async () => {
    // 준비
    const token = newToken();
    const hash = await hashToken(token);

    // 실행 · 확인
    expect(await tokenMatches(token, hash)).toBe(true);
    expect(await tokenMatches(newToken(), hash)).toBe(false);
    expect(await tokenMatches('', hash)).toBe(false);
  });
});
