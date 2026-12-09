import { app } from '@worker/app';
import { localMailbox } from '@worker/notify/local-mailbox';
import { env } from 'cloudflare:workers';
import { vi } from 'vitest';

export const SITEVERIFY = 'https://challenges.cloudflare.com/turnstile/v0/siteverify';
/** 테스트 요청 주소의 출처. Better Auth는 POST의 Origin을 우리 주소와 맞춰 본다 */
export const ORIGIN = 'http://localhost';

let emailSeq = 0;
let ipSeq = 0;

/** 테스트마다 겹치지 않는 손님 이메일 */
export function newEmail(prefix = 'guest'): string {
  return `${prefix}-${(emailSeq += 1)}@example.com`;
}

/** Turnstile 검증 서버를 한 번만 "통과"로 흉내 낸다 (다른 흉내가 있어도 이 한 번이 먼저) */
export function passTurnstileOnce() {
  const spy = vi.isMockFunction(globalThis.fetch)
    ? vi.mocked(globalThis.fetch)
    : vi.spyOn(globalThis, 'fetch');
  spy.mockImplementationOnce(async (request) => {
    const url = request instanceof Request ? request.url : String(request);
    if (url !== SITEVERIFY) throw new Error(`예상 못 한 외부 호출: ${url}`);
    return Response.json({ success: true });
  });
}

export function authPost(path: string, json: unknown, headers: Record<string, string> = {}) {
  return app.request(
    `/api/auth${path}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Origin: ORIGIN, ...headers },
      body: JSON.stringify(json),
    },
    env,
  );
}

/**
 * 코드 받기 (봇 검사 통과 포함). 실제 요청처럼 Cloudflare가 붙이는 손님 IP를 넣는다.
 * IP마다 1분 3번 제한이 있으므로 요청마다 다른 문서용 IP(198.51.100.0/24 등)를 쓴다.
 */
export function requestCode(email: string) {
  passTurnstileOnce();
  return authPost(
    '/email-otp/send-verification-otp',
    { email, type: 'sign-in' },
    { 'X-Turnstile-Token': 'XXXX.DUMMY.TOKEN.XXXX', 'CF-Connecting-IP': nextIp() },
  );
}

/** 요청마다 다른 손님 IP (문서용 주소 198.51.x.x) */
function nextIp(): string {
  ipSeq += 1;
  return `198.51.${Math.floor(ipSeq / 250)}.${ipSeq % 250}`;
}

/** 로컬 메일함에서 그 이메일로 간 가장 최근 코드 */
export function lastCodeFor(email: string): string {
  const mail = localMailbox.list().find((m) => m.to === email);
  const code = mail?.text.match(/\d{6}/)?.[0];
  if (!code) throw new Error('코드 메일이 없음');
  return code;
}

export function verifyCode(email: string, otp: string) {
  return authPost('/sign-in/email-otp', { email, otp }, { 'CF-Connecting-IP': nextIp() });
}

/** Set-Cookie에서 요청에 붙일 Cookie 헤더를 만든다 */
export function cookieOf(res: Response): string {
  return res.headers
    .getSetCookie()
    .map((c) => c.split(';')[0] ?? '')
    .filter((c) => !c.endsWith('='))
    .join('; ');
}

/** 코드 받기 → 코드 적기를 거쳐 로그인한 손님의 Cookie 헤더 */
export async function signIn(email = newEmail()): Promise<string> {
  const sent = await requestCode(email);
  if (sent.status !== 200) throw new Error(`코드 받기 실패 ${sent.status}`);
  const res = await verifyCode(email, lastCodeFor(email));
  if (res.status !== 200) throw new Error(`로그인 실패 ${res.status}`);
  return cookieOf(res);
}
