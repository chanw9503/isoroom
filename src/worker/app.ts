import { Hono } from 'hono';

import type { AppEnv } from './env';
import { handleError, handleNotFound, wrapNonErrors } from './errors/on-error';
import { adminAuth } from './middleware/admin-auth';
import { requestId } from './middleware/request-id';
import { adminBookings } from './routes/admin-bookings';
import { adminInquiries } from './routes/admin-inquiries';
import { adminRoomPhotos } from './routes/admin-room-photos';
import { adminSession } from './routes/admin-session';
import { authRoutes } from './routes/auth';
import { devMails } from './routes/dev-mails';
import { me } from './routes/me';
import { publicAvailability } from './routes/public-availability';
import { publicBookings } from './routes/public-bookings';
import { publicInquiries } from './routes/public-inquiries';
import { publicMedia } from './routes/public-media';
import { publicRooms } from './routes/public-rooms';
import { publicTelemetry } from './routes/public-telemetry';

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
  .route('/', publicInquiries)
  .route('/', publicTelemetry)
  // 손님 이메일 코드 로그인과 내 정보 (ADR 38)
  .route('/', authRoutes)
  .route('/', me)
  // 로컬 개발 전용 (MAIL_CHANNEL=local + localhost가 아니면 404)
  .route('/', devMails)
  // 사장님 API: 인증을 먼저 통과해야 한다 (기본은 거부)
  .use('/admin/*', adminAuth)
  .route('/', adminSession)
  .route('/', adminBookings)
  .route('/', adminInquiries)
  .route('/', adminRoomPhotos);

export type AppType = typeof app;

/** 방 사진 파일 (/media/*). API와 주소가 달라 따로 둔다 (index.ts가 경로로 나눔) */
export const mediaApp = createBaseApp().route('/', publicMedia);
