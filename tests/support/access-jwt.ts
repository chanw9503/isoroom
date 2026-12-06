/**
 * 테스트용 Cloudflare Access 토큰. 테스트마다 RSA 키를 새로 만들고, 공개 키 목록(JWKS)을 돌려준다.
 * 진짜 Access 팀 주소와 키는 쓰지 않는다.
 */
import { systemClock } from '@shared/time/kst';
import { sign } from 'hono/jwt';

export const TEST_ACCESS = {
  teamDomain: 'test-team.cloudflareaccess.com',
  aud: 'test-access-aud',
} as const;

type Claims = { aud?: string; iss?: string; exp?: number; email?: string };

export async function accessKeys(kid = 'test-key') {
  const pair = (await crypto.subtle.generateKey(
    {
      name: 'RSASSA-PKCS1-v1_5',
      modulusLength: 2048,
      publicExponent: new Uint8Array([1, 0, 1]),
      hash: 'SHA-256',
    },
    true,
    ['sign', 'verify'],
  )) as CryptoKeyPair;
  const privateJwk = (await crypto.subtle.exportKey('jwk', pair.privateKey)) as JsonWebKey;
  const publicJwk = (await crypto.subtle.exportKey('jwk', pair.publicKey)) as JsonWebKey;
  const nowSec = Math.floor(systemClock.now() / 1000);

  /** 기본은 올바른 토큰 (aud·iss 맞음, 1시간 뒤 만료). over로 하나씩 틀리게 만든다. */
  async function token(over: Claims = {}) {
    const payload = {
      aud: [TEST_ACCESS.aud],
      iss: `https://${TEST_ACCESS.teamDomain}`,
      exp: nowSec + 3600,
      iat: nowSec - 10,
      email: 'owner@example.com',
      ...over,
    };
    return sign(payload, { ...privateJwk, alg: 'RS256', kid }, 'RS256');
  }

  return { jwks: { keys: [{ ...publicJwk, alg: 'RS256', kid, use: 'sig' }] }, token, nowSec };
}
