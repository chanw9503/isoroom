import type { Context } from 'hono';
import { createMiddleware } from 'hono/factory';
import type { ContentfulStatusCode } from 'hono/utils/http-status';

import { statusOf, type ErrorCode } from '@shared/errors/error-codes';
import type { ProblemDetails } from '@shared/errors/problem-details';

import type { AppEnv } from '../env';
import { errorNameOf, logFailure } from '../lib/logger';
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

/** Error가 아닌 값(문자열 등)이 던져졌을 때 감싸는 에러. 값 자체는 버린다 (로그에 새지 않게). */
class NonError extends Error {
  override name = 'NonError';
}

/**
 * Hono의 onError는 Error만 받고, 문자열 같은 값은 그대로 밖으로 내보낸다.
 * 가장 바깥 미들웨어에서 Error로 감싸 onError가 처리하게 한다.
 */
export const wrapNonErrors = createMiddleware<AppEnv>(async (_c, next) => {
  try {
    await next();
  } catch (thrown) {
    throw thrown instanceof Error ? thrown : new NonError();
  }
});

/** app.onError: 모든 실패를 Problem Details로 바꾸는 유일한 곳. */
export function handleError(err: unknown, c: Context<AppEnv>): Response {
  const code: ErrorCode = err instanceof AppError ? err.code : 'INTERNAL';
  logFailure({
    requestId: c.get('requestId'),
    code,
    route: c.req.routePath,
    ...(!(err instanceof AppError)
      ? { errorName: errorNameOf(err) }
      : code === 'INTERNAL' && err.cause !== undefined
        ? { errorName: errorNameOf(err.cause) }
        : {}),
  });
  return problemResponse(c, code, err instanceof AppError ? err.fields : undefined);
}

/** app.notFound: 없는 API 주소. 실제 주소는 로그에 남기지 않는다. */
export function handleNotFound(c: Context<AppEnv>): Response {
  logFailure({ requestId: c.get('requestId'), code: 'NOT_FOUND', route: '*' });
  return problemResponse(c, 'NOT_FOUND');
}
