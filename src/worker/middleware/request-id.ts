import { createMiddleware } from 'hono/factory';

import type { AppEnv } from '../env';

/** 요청마다 문의 코드를 만들어 응답 헤더 X-Request-Id와 로그에 쓴다. */
export const requestId = createMiddleware<AppEnv>(async (c, next) => {
  const id = crypto.randomUUID();
  c.set('requestId', id);
  c.header('X-Request-Id', id);
  await next();
});
