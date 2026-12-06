import { systemClock } from '@shared/time/kst';

import { app } from './app';
import { getDb } from './db/client';
import { expirePendingBookings } from './jobs/expire-pending-bookings';

export default {
  fetch: app.fetch,
  // 5분마다 도는 정기 작업 (wrangler.jsonc triggers): 기한 지난 입금 대기 만료. 메일 보내기는 M5에서 붙인다.
  async scheduled(_controller, env, ctx) {
    ctx.waitUntil(expirePendingBookings(getDb(env), systemClock, env.STUDIO_ID));
  },
} satisfies ExportedHandler<Env>;
