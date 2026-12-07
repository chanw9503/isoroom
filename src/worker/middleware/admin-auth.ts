import type { Context } from 'hono';
import { createMiddleware } from 'hono/factory';
import { verifyWithJwks } from 'hono/jwt';

import type { AppEnv } from '../env';
import { AppError } from '../errors/app-error';

/** 로컬 개발에서 인증을 건너뛸 때 쓰는 사장님 이메일 (장부 기록에 남는다) */
const LOCAL_OWNER_EMAIL = 'local-owner@localhost';
const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]']);

/** 공개 키 목록을 Cloudflare 가장자리에 잠깐 보관해 요청마다 받지 않게 한다 (초) */
const JWKS_CACHE_SECONDS = 300;

function isLocalRequest(url: string): boolean {
  return LOCAL_HOSTS.has(new URL(url).hostname);
}

/** 플랫폼이 넘겨 준 Access 신원 창구. 실행 맥락이 없는 호출(테스트의 app.request 등)에서는 없다 */
function accessContextOf(c: Context<AppEnv>): CloudflareAccessContext | undefined {
  try {
    // Hono의 실행 맥락 타입에는 아직 access가 없어 Workers 타입의 모양으로 읽는다
    const ctx: { waitUntil: unknown; access?: CloudflareAccessContext } = c.executionCtx;
    return ctx.access;
  } catch {
    return undefined;
  }
}

/**
 * /api/admin/* 의 관리자 인증 (worker.md "관리자 인증"). Cloudflare Access가 붙여 주는
 * `Cf-Access-Jwt-Assertion` 토큰의 서명(팀 공개 키), 발급자(iss), 대상 앱(aud), 만료(exp)를 검증한다.
 * 설정이 없거나 검증이 하나라도 실패하면 401 UNAUTHENTICATED. 기본은 거부.
 *
 * 사장님 Worker(ADMIN_ENABLED=1)에서만 연다 (ADR 31). Worker 단위 Access가 신원(ctx.access)을 넘겨 주면
 * 그것을 먼저 쓰고, 없으면 토큰을 검사한다.
 *
 * 건너뛰기: 사장님 Worker이면서 ADMIN_AUTH_BYPASS=local 이고 요청 주소가 내 컴퓨터(localhost)일 때만.
 * 로컬 개발 서버는 scripts/local-dev-worker.ts가 ADMIN_ENABLED를 켠다.
 * 미리보기·운영 주소에서는 설정이 실수로 들어가도 켜지지 않는다.
 */
export const adminAuth = createMiddleware<AppEnv>(async (c, next) => {
  // 관리자 API는 사장님 Worker(env.admin)에서만 연다. 손님 Worker는 무엇이 와도 거절 (ADR 31)
  if (c.env.ADMIN_ENABLED !== '1') throw new AppError('UNAUTHENTICATED');

  if (c.env.ADMIN_AUTH_BYPASS === 'local' && isLocalRequest(c.req.url)) {
    c.set('ownerEmail', LOCAL_OWNER_EMAIL);
    return next();
  }

  // Worker 단위 Access가 검증해 넘겨 준 신원이 있으면 그것을 쓴다 (요청으로는 꾸밀 수 없는 값)
  const access = accessContextOf(c);
  if (access) {
    const identity = await access.getIdentity().catch(() => undefined);
    if (!identity?.email) throw new AppError('UNAUTHENTICATED');
    c.set('ownerEmail', identity.email);
    return next();
  }

  const teamDomain = c.env.ACCESS_TEAM_DOMAIN;
  const aud = c.env.ACCESS_AUD;
  const token = c.req.header('Cf-Access-Jwt-Assertion');
  if (!teamDomain || !aud || !token) throw new AppError('UNAUTHENTICATED');

  let payload: Record<string, unknown>;
  try {
    const res = await fetch(`https://${teamDomain}/cdn-cgi/access/certs`, {
      cf: { cacheTtl: JWKS_CACHE_SECONDS, cacheEverything: true },
    });
    if (!res.ok) throw new Error('jwks');
    const { keys } = (await res.json()) as { keys: Parameters<typeof verifyWithJwks>[1]['keys'] };
    payload = await verifyWithJwks(token, {
      keys,
      allowedAlgorithms: ['RS256'],
      verification: { aud, iss: `https://${teamDomain}` },
    });
  } catch {
    // 원인(위조·만료·네트워크)은 응답·로그에 남기지 않는다
    throw new AppError('UNAUTHENTICATED');
  }

  // Hono는 exp가 없으면 만료 검사를 건너뛴다. Access 토큰에는 늘 있으므로 없으면 거부한다
  if (typeof payload.exp !== 'number' || typeof payload.email !== 'string' || !payload.email) {
    throw new AppError('UNAUTHENTICATED');
  }
  c.set('ownerEmail', payload.email);
  return next();
});

/** 관리자 라우트에서 검증된 사장님 이메일. 인증을 거치지 않은 곳에서 부르면 UNAUTHENTICATED (기본은 거부). */
export function ownerEmailOf(c: Context<AppEnv>): string {
  const email = c.get('ownerEmail');
  if (!email) throw new AppError('UNAUTHENTICATED');
  return email;
}
