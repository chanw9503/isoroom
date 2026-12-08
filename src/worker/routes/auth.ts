import type { ErrorCode } from '@shared/errors/error-codes';
import { Hono } from 'hono';
import { z } from 'zod';

import { authOf } from '../auth/auth-of';
import type { AppEnv } from '../env';
import { AppError } from '../errors/app-error';
import { parseInput } from '../lib/parse-input';
import { assertHuman } from '../middleware/turnstile';

const SEND_CODE = '/api/auth/email-otp/send-verification-otp';
const SIGN_IN = '/api/auth/sign-in/email-otp';

/** 이메일을 받는 주소는 우리가 먼저 형식을 본다 (Better Auth는 틀린 이메일도 "코드 틀림"으로 답함) */
const emailBodySchema = z.looseObject({ email: z.email().max(254) });

/** 열어 두는 Better Auth 주소. 나머지(비밀번호 가입 등)는 404 (ADR 38) */
const OPEN_PATHS = new Set([SEND_CODE, SIGN_IN, '/api/auth/sign-out', '/api/auth/get-session']);

/** Better Auth 실패를 우리 에러 코드로 바꾼다 (화면에 서버 메시지를 보여 주지 않음, 절대 규칙 4) */
async function codeOf(res: Response): Promise<ErrorCode> {
  if (res.status === 429) return 'RATE_LIMITED';
  if (res.status === 404) return 'NOT_FOUND';
  const body = (await res.json().catch(() => ({}))) as { code?: unknown };
  if (body.code === 'INVALID_OTP') return 'LOGIN_CODE_INVALID';
  if (body.code === 'OTP_EXPIRED' || body.code === 'TOO_MANY_ATTEMPTS') return 'LOGIN_CODE_EXPIRED';
  return res.status < 500 ? 'VALIDATION' : 'INTERNAL';
}

/**
 * 손님 이메일 코드 로그인 (Better Auth). 코드 받기에는 봇 검사를 먼저 한다 (토큰은 X-Turnstile-Token 헤더).
 * 성공 응답(로그인 쿠키 포함)은 그대로 넘기고, 실패는 AppError로 바꾼다.
 */
export const authRoutes = new Hono<AppEnv>().on(['GET', 'POST'], '/auth/*', async (c) => {
  const path = new URL(c.req.url).pathname;
  if (!OPEN_PATHS.has(path)) throw new AppError('NOT_FOUND');
  if (path === SEND_CODE || path === SIGN_IN) {
    const body: unknown = await c.req.raw
      .clone()
      .json()
      .catch(() => null);
    parseInput(emailBodySchema, body);
  }
  if (path === SEND_CODE) {
    const token = c.req.header('X-Turnstile-Token');
    if (!token) throw new AppError('VALIDATION');
    await assertHuman(c.env.TURNSTILE_SECRET, {
      token,
      ip: c.req.header('CF-Connecting-IP') ?? null,
      hostname: new URL(c.req.url).hostname,
    });
  }
  const res = await authOf(c).handler(c.req.raw);
  if (res.ok) return res;
  throw new AppError(await codeOf(res));
});
