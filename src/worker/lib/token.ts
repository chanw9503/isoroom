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

/** 추측할 수 없는 새 토큰 (base64url) */
export function newToken(): string {
  return toBase64Url(crypto.getRandomValues(new Uint8Array(TOKEN_BYTES)));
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
