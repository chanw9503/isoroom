import { defineConfig, devices } from '@playwright/test';

const PORT = 5173;
/** auth.setup.ts가 만드는 로그인한 손님 쿠키 */
const GUEST_STATE = 'tests/e2e/.auth/guest.json';

export default defineConfig({
  testDir: 'tests/e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  // 가끔 실패하는 테스트를 재시도로 덮지 않는다 (.claude/rules/testing.md)
  retries: 0,
  reporter: process.env.CI ? [['github'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: 'retain-on-failure',
    locale: 'ko-KR',
    timezoneId: 'Asia/Seoul',
  },
  projects: [
    // 로그인한 손님 쿠키를 한 번 만들어 모든 기기가 같이 쓴다 (ADR 38)
    { name: 'setup', testMatch: /auth\.setup\.ts/ },
    {
      name: 'mobile-safari',
      use: { ...devices['iPhone 15'], storageState: GUEST_STATE },
      dependencies: ['setup'],
    },
    {
      name: 'mobile-chrome',
      use: { ...devices['Pixel 7'], storageState: GUEST_STATE },
      dependencies: ['setup'],
    },
    {
      name: 'desktop',
      use: { ...devices['Desktop Chrome'], storageState: GUEST_STATE },
      dependencies: ['setup'],
    },
  ],
  webServer: {
    command: `pnpm dev --port ${PORT} --strictPort`,
    url: `http://localhost:${PORT}/api/health`,
    reuseExistingServer: !process.env.CI,
    timeout: 60_000,
  },
});
