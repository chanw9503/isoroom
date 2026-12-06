import { AppError } from '../errors/app-error';

const SITEVERIFY = 'https://challenges.cloudflare.com/turnstile/v0/siteverify';

/**
 * 봇 검사 (Cloudflare Turnstile). 통과하지 못하면 BOT_CHECK_FAILED.
 * Turnstile 토큰은 한 번만 쓸 수 있어서, 우리 중복 방지 키를 Turnstile의 idempotency_key로 넘긴다.
 * 그러면 같은 신청의 재시도는 같은 봇 검사 토큰으로 다시 확인할 수 있다.
 * 토큰·IP는 로그에 남기지 않는다.
 */
export async function assertHuman(
  secret: string | undefined,
  { token, idempotencyKey, ip }: { token: string; idempotencyKey?: string; ip: string | null },
): Promise<void> {
  // 비밀값이 없으면 설정 실수다. 검사를 건너뛰지 않는다 (기본은 거부).
  if (!secret) throw new Error('TURNSTILE_SECRET is not set');
  const form = new FormData();
  form.append('secret', secret);
  form.append('response', token);
  if (idempotencyKey) form.append('idempotency_key', idempotencyKey);
  if (ip) form.append('remoteip', ip);

  let success = false;
  try {
    const res = await fetch(SITEVERIFY, { method: 'POST', body: form });
    const outcome: unknown = res.ok ? await res.json() : null;
    success =
      typeof outcome === 'object' &&
      outcome !== null &&
      'success' in outcome &&
      outcome.success === true;
  } catch {
    // 검사 서버에 닿지 못하면 통과시키지 않는다
    success = false;
  }
  if (!success) throw new AppError('BOT_CHECK_FAILED');
}
