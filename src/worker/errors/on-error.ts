import type { Context } from 'hono';
import type { ContentfulStatusCode } from 'hono/utils/http-status';

import { statusOf, type ErrorCode } from '@shared/errors/error-codes';
import type { ProblemDetails } from '@shared/errors/problem-details';

import type { AppEnv } from '../env';
import { logFailure } from '../lib/logger';
import { AppError } from './app-error';

function problemResponse(
  c: Context<AppEnv>,
  code: ErrorCode,
  fields?: Record<string, ErrorCode>,
): Response {
  const status = statusOf(code);
  const body: ProblemDetails = {
    type: 'about:blank',
    title: code,
    status,
    code,
    requestId: c.get('requestId'),
    ...(fields ? { fields } : {}),
  };
  // 코드 표의 상태는 모두 400~599 (error-codes.test.ts가 확인)
  return c.body(JSON.stringify(body), status as ContentfulStatusCode, {
    'Content-Type': 'application/problem+json',
  });
}

/** app.onError: 모든 실패를 Problem Details로 바꾸는 유일한 곳. */
export function handleError(err: unknown, c: Context<AppEnv>): Response {
  const code: ErrorCode = err instanceof AppError ? err.code : 'INTERNAL';
  logFailure({ requestId: c.get('requestId'), code, route: c.req.routePath });
  return problemResponse(c, code, err instanceof AppError ? err.fields : undefined);
}

/** app.notFound: 없는 API 주소. 실제 주소는 로그에 남기지 않는다. */
export function handleNotFound(c: Context<AppEnv>): Response {
  logFailure({ requestId: c.get('requestId'), code: 'NOT_FOUND', route: '*' });
  return problemResponse(c, 'NOT_FOUND');
}
