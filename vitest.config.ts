import { cloudflareTest } from '@cloudflare/vitest-plugin';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

const fromRoot = (path: string) => fileURLToPath(new URL(path, import.meta.url));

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
        plugins: [cloudflareTest({ wrangler: { configPath: './wrangler.jsonc' } })],
        test: {
          name: 'worker',
          include: [
            'src/worker/**/*.test.ts',
            'src/shared/**/*.test.ts',
            'tests/worker/**/*.test.ts',
          ],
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
