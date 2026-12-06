import { Hono } from 'hono';

import type { AppEnv } from './env';
import { handleError, handleNotFound, wrapNonErrors } from './errors/on-error';
import { requestId } from './middleware/request-id';
import { publicAvailability } from './routes/public-availability';
import { publicBookings } from './routes/public-bookings';
import { publicInquiries } from './routes/public-inquiries';
import { publicRooms } from './routes/public-rooms';

/** 공통 미들웨어와 에러 처리를 붙인 Hono 앱. 테스트에서도 이 함수로 앱을 만든다. */
export function createBaseApp(): Hono<AppEnv> {
  const app = new Hono<AppEnv>();
  app.use(requestId);
  app.use(wrapNonErrors);
  app.onError(handleError);
  app.notFound(handleNotFound);
  return app;
}

export const app = createBaseApp()
  .basePath('/api')
  .get('/health', (c) => c.json({ status: 'ok' as const }))
  .route('/', publicRooms)
  .route('/', publicAvailability)
  .route('/', publicBookings)
  .route('/', publicInquiries);

export type AppType = typeof app;
