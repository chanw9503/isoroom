import type { D1Migration } from 'cloudflare:test';

declare global {
  namespace Cloudflare {
    interface Env {
      /** 테스트 전용: vitest.config.ts가 넘기는 마이그레이션 목록 */
      TEST_MIGRATIONS: D1Migration[];
    }
  }
}
