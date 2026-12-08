import { cloudflareTest, readD1Migrations } from '@cloudflare/vitest-plugin';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

const fromRoot = (path: string) => fileURLToPath(new URL(path, import.meta.url));

// 서버 테스트는 파일마다 새 D1에 마이그레이션을 적용한 뒤 시작한다 (tests/support/setup-d1.ts)
const migrations = await readD1Migrations(fromRoot('./migrations'));

const alias = {
  '@shared': fromRoot('./src/shared'),
  '@worker': fromRoot('./src/worker'),
  '@client': fromRoot('./src/client'),
};

export default defineConfig({
  test: {
    coverage: {
      // Workers 테스트 환경은 V8 커버리지를 지원하지 않는다
      provider: 'istanbul',
      // 숫자 목표는 예약 판정(services)과 공통 코드(shared)에만 둔다
      include: ['src/worker/services/**', 'src/shared/**'],
      exclude: ['**/*.test.ts'],
      thresholds: { lines: 90, branches: 90, functions: 90, statements: 90 },
    },
    projects: [
      {
        resolve: { alias },
        plugins: [
          cloudflareTest({
            wrangler: { configPath: './wrangler.jsonc' },
            miniflare: {
              // 마이그레이션 테스트 전용 빈 D1 (이전 마이그레이션까지만 적용해 보고 다음 것을 적용한다)
              d1Databases: { MIGRATION_TEST_DB: 'migration-test' },
              bindings: {
                TEST_MIGRATIONS: migrations,
                // Turnstile 공개 테스트 키 ("항상 통과"). 실제 검사 서버 호출은 테스트에서 흉내 낸다
                TURNSTILE_SECRET: '1x0000000000000000000000000000000AA',
                // 테스트 전용 값 (운영 값은 사람이 등록)
                BOOKING_TOKEN_SECRET: 'test-only-booking-token-secret',
                // 로그인 세션 서명용 테스트 값 (ADR 38). 운영 값은 사람이 등록
                BETTER_AUTH_SECRET: 'test-only-better-auth-secret-0123456789abcdef',
                // 메일은 밖으로 보내지 않고 로컬 메일함에 둔다 (코드를 테스트에서 읽음)
                MAIL_CHANNEL: 'local',
              },
            },
          }),
        ],
        test: {
          name: 'worker',
          include: [
            'src/worker/**/*.test.ts',
            'src/shared/**/*.test.ts',
            'tests/worker/**/*.test.ts',
          ],
          setupFiles: ['tests/support/setup-d1.ts'],
        },
      },
      {
        test: {
          name: 'tools',
          environment: 'node',
          include: ['scripts/**/*.test.ts', 'tools/**/*.test.ts', '.claude/hooks/**/*.test.ts'],
        },
      },
      {
        resolve: { alias },
        test: {
          name: 'client',
          environment: 'jsdom',
          include: ['src/client/**/*.test.{ts,tsx}'],
          setupFiles: ['src/client/test/setup.ts'],
          // 토큰 테스트가 tokens.css·index.css 원문을 ?raw로 읽는다 (기본값은 CSS를 빈 문자열로 바꿈)
          css: { include: [/(tokens|index)\.css/] },
        },
      },
    ],
  },
});
