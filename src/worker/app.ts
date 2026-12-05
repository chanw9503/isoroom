import { Hono } from 'hono';

import type { AppEnv } from './env';

/** 공통 미들웨어와 에러 처리를 붙인 Hono 앱. 테스트에서도 이 함수로 앱을 만든다. */
export function createBaseApp(): Hono<AppEnv> {
  return new Hono<AppEnv>();
}

export const app = createBaseApp()
  .basePath('/api')
  .get('/health', (c) => c.json({ status: 'ok' as const }));

export type AppType = typeof app;
