import { defineConfig } from 'drizzle-kit';

// 마이그레이션 SQL만 만든다. 적용은 wrangler가 한다 (로컬: db:migrate:local, 운영: 사람이 --remote).
export default defineConfig({
  dialect: 'sqlite',
  schema: './src/worker/db/schema.ts',
  out: './migrations',
  casing: 'snake_case',
});
