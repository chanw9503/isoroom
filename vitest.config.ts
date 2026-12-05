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
    // 화면 테스트는 작업 5부터 생긴다.
    passWithNoTests: true,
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
        },
      },
    ],
  },
});
