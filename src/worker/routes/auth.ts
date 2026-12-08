import type { ErrorCode } from '@shared/errors/error-codes';
import { systemClock } from '@shared/time/kst';
import { Hono } from 'hono';
import { z } from 'zod';

import { authOf } from '../auth/auth-of';
import { getDb } from '../db/client';
import type { AppEnv } from '../env';
import { AppError } from '../errors/app-error';
import { parseInput } from '../lib/parse-input';
import { assertHuman } from '../middleware/turnstile';
import { assertLoginCodeQuota } from '../services/login-limits';

const SEND_CODE = '/api/auth/email-otp/send-verification-otp';
const SIGN_IN = '/api/auth/sign-in/email-otp';
const SIGN_OUT = '/api/auth/sign-out';

/** 열어 두는 Better Auth 주소. 나머지(비밀번호 가입, 세션 토큰을 본문으로 주는 get-session 등)는 404 (ADR 38) */
const OPEN_PATHS = new Set([SEND_CODE, SIGN_IN, SIGN_OUT]);

/** 코드 받기는 로그인 코드만 (비밀번호 찾기 등은 쓰지 않음). 이메일 형식은 우리가 먼저 본다 */
const sendCodeSchema = z.looseObject({ email: z.email().max(254), type: z.literal('sign-in') });
/** Better Auth는 틀린 이메일도 "코드 틀림"으로 답하므로 형식을 먼저 본다 */
const signInSchema = z.looseObject({ email: z.email().max(254) });

/** Better Auth 실패를 우리 에러 코드로 바꾼다 (화면에 서버 메시지를 보여 주지 않음, 절대 규칙 4) */
async function codeOf(res: Response): Promise<ErrorCode> {
  if (res.status === 429) return 'RATE_LIMITED';
  if (res.status === 404) return 'NOT_FOUND';
  const body = (await res.json().catch(() => ({}))) as { code?: unknown };
  if (body.code === 'INVALID_OTP') return 'LOGIN_CODE_INVALID';
  if (body.code === 'OTP_EXPIRED' || body.code === 'TOO_MANY_ATTEMPTS') return 'LOGIN_CODE_EXPIRED';
  return res.status < 500 ? 'VALIDATION' : 'INTERNAL';
}

/** JSON 본문을 읽는다. 원래 요청은 Better Auth가 다시 읽으므로 복사본에서 */
function bodyOf(request: Request): Promise<unknown> {
  return request
    .clone()
    .json()
    .catch(() => null);
}

/**
 * 손님 이메일 코드 로그인 (Better Auth). 코드 받기는 봇 검사(X-Turnstile-Token 헤더)와
 * 같은 이메일 1분 3번 제한을 먼저 한다. 로그인 성공은 쿠키만 넘기고 본문에서 세션 토큰을 뺀다.
 * 실패는 AppError로 바꾼다.
 */
export const authRoutes = new Hono<AppEnv>().on(['GET', 'POST'], '/auth/*', async (c) => {
  const path = new URL(c.req.url).pathname;
  if (!OPEN_PATHS.has(path)) throw new AppError('NOT_FOUND');

  if (path === SEND_CODE) {
    const { email } = parseInput(sendCodeSchema, await bodyOf(c.req.raw));
    const token = c.req.header('X-Turnstile-Token');
    if (!token) throw new AppError('VALIDATION');
    await assertHuman(c.env.TURNSTILE_SECRET, {
      token,
      ip: c.req.header('CF-Connecting-IP') ?? null,
      hostname: new URL(c.req.url).hostname,
    });
    await assertLoginCodeQuota(getDb(c.env), systemClock, email);
  }
  if (path === SIGN_IN) parseInput(signInSchema, await bodyOf(c.req.raw));

  const res = await authOf(c).handler(c.req.raw);
  if (!res.ok) throw new AppError(await codeOf(res));
  if (path !== SIGN_IN) return res;
  // 로그인 성공: 쿠키만 넘기고 본문(세션 토큰·계정 id)은 버린다. 화면은 /api/me로 손님을 안다
  const out = c.json({ ok: true as const });
  for (const cookie of res.headers.getSetCookie()) out.headers.append('Set-Cookie', cookie);
  return out;
});
