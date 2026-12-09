import type { Context } from 'hono';

import type { AppEnv } from '../env';
import { createAuth } from './create-auth';

/** 실행 맥락의 waitUntil. app.request로 부르는 테스트에는 실행 맥락이 없다 */
function waitUntilOf(c: Context<AppEnv>) {
  try {
    const ctx = c.executionCtx;
    return (promise: Promise<unknown>) => ctx.waitUntil(promise);
  } catch {
    return undefined;
  }
}

/** 이 요청의 손님 로그인 (요청 주소를 기준으로 만든다) */
export function authOf(c: Context<AppEnv>) {
  return createAuth(c.env, {
    origin: new URL(c.req.url).origin,
    requestId: c.get('requestId'),
    waitUntil: waitUntilOf(c),
  });
}
