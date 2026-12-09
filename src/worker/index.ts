import { MEDIA_PATH } from '@shared/constants/room-photos';
import { systemClock } from '@shared/time/kst';

import { app, mediaApp } from './app';
import { siteApp } from './site-app';
import { getDb } from './db/client';
import { expirePendingBookings } from './jobs/expire-pending-bookings';

export default {
  // API, 사진(/media/*), 그 밖의 페이지(검색용 정보를 끼워 넣음, ADR 41). 빌드 파일은 Worker를 거치지 않는다 (wrangler.jsonc run_worker_first)
  fetch(request, env, ctx) {
    const { pathname } = new URL(request.url);
    if (pathname.startsWith('/api/')) return app.fetch(request, env, ctx);
    if (pathname.startsWith(MEDIA_PATH)) return mediaApp.fetch(request, env, ctx);
    return siteApp.fetch(request, env, ctx);
  },
  // 5분마다 도는 정기 작업 (wrangler.jsonc triggers): 기한 지난 입금 대기 만료. 메일 보내기는 M5에서 붙인다.
  async scheduled(_controller, env, ctx) {
    ctx.waitUntil(expirePendingBookings(getDb(env), systemClock, env.STUDIO_ID));
  },
} satisfies ExportedHandler<Env>;
