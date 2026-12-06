/** 손님 확인 링크의 토큰. 원문은 손님에게만 주고 DB에는 해시만 둔다 (worker.md "손님 확인 링크"). */

const TOKEN_BYTES = 32; // 256비트

function toBase64Url(bytes: Uint8Array): string {
  let text = '';
  for (const byte of bytes) text += String.fromCharCode(byte);
  return btoa(text).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function toHex(buffer: ArrayBuffer): string {
  return [...new Uint8Array(buffer)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

/** 추측할 수 없는 무작위 토큰 (base64url). 예약 토큰에는 쓰지 않는다 (bookingToken, ADR 0025). 테스트에서 틀린 토큰을 만들 때 쓴다. */
export function newToken(): string {
  return toBase64Url(crypto.getRandomValues(new Uint8Array(TOKEN_BYTES)));
}

/**
 * 예약의 확인 토큰. 서버 비밀값과 예약 id로 계산해, 같은 예약이면 언제나 같은 값이다 (ADR 0025).
 * 그래서 같은 중복 방지 키로 다시 온 신청에도 같은 링크를 줄 수 있다. DB에는 여전히 해시만 둔다.
 */
export async function bookingToken(secret: string, bookingId: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const mac = await crypto.subtle.sign(
    'HMAC',
    key,
    new TextEncoder().encode(`booking-token:v1:${bookingId}`),
  );
  return toBase64Url(new Uint8Array(mac));
}

/** 토큰의 SHA-256 해시 (16진수) */
export async function hashToken(token: string): Promise<string> {
  return toHex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token)));
}

/** 토큰이 저장된 해시와 맞는지. 비교는 상수 시간으로 한다. */
export async function tokenMatches(token: string, storedHash: string): Promise<boolean> {
  const actual = new TextEncoder().encode(await hashToken(token));
  const expected = new TextEncoder().encode(storedHash);
  if (actual.byteLength !== expected.byteLength) return false;
  return crypto.subtle.timingSafeEqual(actual, expected);
}
