import type { D1Migration } from 'cloudflare:test';

declare global {
  namespace Cloudflare {
    interface Env {
      /** 테스트 전용: vitest.config.ts가 넘기는 마이그레이션 목록 */
      TEST_MIGRATIONS: D1Migration[];
      /** 테스트 전용: 마이그레이션을 단계별로 적용해 보는 빈 D1 */
      MIGRATION_TEST_DB: D1Database;
    }
  }
}
