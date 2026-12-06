import { AppError } from '../errors/app-error';

const SITEVERIFY = 'https://challenges.cloudflare.com/turnstile/v0/siteverify';

/**
 * Cloudflare 공개 테스트 비밀 키 (1x…: 항상 통과, 2x…: 항상 실패, 3x…: 토큰 재사용 오류).
 * 이 키들은 사이트 주소를 늘 example.com으로 돌려주므로 주소 확인을 건너뛴다 (로컬·테스트·미리보기용).
 */
const TEST_SECRET = /^[123]x0{30,}A{2}$/;

/**
 * 봇 검사 (Cloudflare Turnstile). 통과하지 못하면 BOT_CHECK_FAILED.
 * Turnstile 토큰은 한 번만 쓸 수 있어서, 우리 중복 방지 키를 Turnstile의 idempotency_key로 넘긴다.
 * 그러면 같은 신청의 재시도는 같은 봇 검사 토큰으로 다시 확인할 수 있다.
 * 실제 키라면 검사 결과의 사이트 주소(hostname)가 요청을 받은 우리 주소와 같아야 한다 (다른 사이트에서 받은 토큰 거부).
 * 토큰·IP는 로그에 남기지 않는다.
 */
export async function assertHuman(
  secret: string | undefined,
  {
    token,
    idempotencyKey,
    ip,
    hostname,
  }: { token: string; idempotencyKey?: string; ip: string | null; hostname: string },
): Promise<void> {
  // 비밀값이 없으면 설정 실수다. 검사를 건너뛰지 않는다 (기본은 거부).
  if (!secret) throw new AppError('INTERNAL');
  const form = new FormData();
  form.append('secret', secret);
  form.append('response', token);
  if (idempotencyKey) form.append('idempotency_key', idempotencyKey);
  if (ip) form.append('remoteip', ip);

  let success = false;
  try {
    const res = await fetch(SITEVERIFY, { method: 'POST', body: form });
    const outcome: unknown = res.ok ? await res.json() : null;
    const result = (typeof outcome === 'object' && outcome !== null ? outcome : {}) as {
      success?: unknown;
      hostname?: unknown;
    };
    success = result.success === true && (TEST_SECRET.test(secret) || result.hostname === hostname);
  } catch {
    // 검사 서버에 닿지 못하면 통과시키지 않는다
    success = false;
  }
  if (!success) throw new AppError('BOT_CHECK_FAILED');
}
