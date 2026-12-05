import { app } from './app';

export default {
  fetch: app.fetch,
  // 5분마다 도는 정기 작업. 기한 지난 예약 정리와 메일 보내기는 M1에서 붙인다.
  async scheduled() {},
} satisfies ExportedHandler<Env>;
