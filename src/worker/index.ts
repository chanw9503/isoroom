import { MEDIA_PATH } from '@shared/constants/room-photos';
import { systemClock } from '@shared/time/kst';

import { app, mediaApp } from './app';
import { getDb } from './db/client';
import { expirePendingBookings } from './jobs/expire-pending-bookings';

export default {
  // 사진(/media/*)만 따로, 나머지는 API (wrangler.jsonc run_worker_first)
  fetch(request, env, ctx) {
    const isMedia = new URL(request.url).pathname.startsWith(MEDIA_PATH);
    return (isMedia ? mediaApp : app).fetch(request, env, ctx);
  },
  // 5분마다 도는 정기 작업 (wrangler.jsonc triggers): 기한 지난 입금 대기 만료. 메일 보내기는 M5에서 붙인다.
  async scheduled(_controller, env, ctx) {
    ctx.waitUntil(expirePendingBookings(getDb(env), systemClock, env.STUDIO_ID));
  },
} satisfies ExportedHandler<Env>;
