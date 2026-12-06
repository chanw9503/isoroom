import { applyD1Migrations } from 'cloudflare:test';
import { env } from 'cloudflare:workers';

// 테스트 파일마다 새 D1이 생긴다. 시작 전에 마이그레이션을 적용한다.
await applyD1Migrations(env.DB, env.TEST_MIGRATIONS);
