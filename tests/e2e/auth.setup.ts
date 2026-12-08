import { expect, test as setup } from '@playwright/test';

import { DUMMY_TURNSTILE_TOKEN, lastLoginCode, newGuestEmail } from './support/login';

// 예약·문의 e2e가 쓸 로그인한 손님 쿠키를 한 번만 만든다 (코드 받기 횟수 제한을 아끼려고).
// 로그인 화면 자체는 booking.spec.ts의 첫 테스트가 로그인 전 상태로 확인한다.

/** playwright.config.ts의 storageState와 같은 곳 */
const GUEST_STATE = 'tests/e2e/.auth/guest.json';

setup('손님 로그인 쿠키를 만든다', async ({ request, baseURL }) => {
  const email = newGuestEmail();
  const headers = { Origin: baseURL ?? '' };

  const sent = await request.post('/api/auth/email-otp/send-verification-otp', {
    data: { email, type: 'sign-in' },
    headers: { ...headers, 'X-Turnstile-Token': DUMMY_TURNSTILE_TOKEN },
  });
  expect(sent.status()).toBe(200);

  const signedIn = await request.post('/api/auth/sign-in/email-otp', {
    data: { email, otp: await lastLoginCode(request, email) },
    headers,
  });
  expect(signedIn.status()).toBe(200);

  await request.storageState({ path: GUEST_STATE });
});
