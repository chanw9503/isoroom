import { expect, type APIRequestContext, type Page } from '@playwright/test';

// 손님 이메일 코드 로그인 (ADR 38). 로컬 개발 서버는 메일을 보내지 않고 로컬 메일함(/api/dev/mails)에 둔다.

/** 봇 검사 가짜 토큰. 서버는 공개 테스트 비밀 키(항상 통과)로 검사한다 */
export const DUMMY_TURNSTILE_TOKEN = 'XXXX.DUMMY.TOKEN.XXXX';

export const randomDigits = (length: number) =>
  Array.from({ length }, () => Math.floor(Math.random() * 10)).join('');

export const newGuestEmail = () => `e2e-${randomDigits(8)}@example.com`;

type Mail = { template: string; to: string; subject: string };

/** 로컬 메일함에서 이 주소로 온 마지막 로그인 코드 */
export async function lastLoginCode(request: APIRequestContext, email: string): Promise<string> {
  let code: string | undefined;
  await expect(async () => {
    const res = await request.get('/api/dev/mails');
    const { mails } = (await res.json()) as { mails: Mail[] };
    const mail = mails.find((m) => m.template === 'login-code' && m.to === email);
    code = /(\d{6})$/.exec(mail?.subject ?? '')?.[1];
    expect(code, `${email} 로 온 로그인 코드`).toBeDefined();
  }).toPass({ timeout: 10_000 });
  return code ?? '';
}

/** 화면에서 이메일 → 동의 → 코드 받기 → 메일함의 코드 적기 */
export async function signInOnPage(page: Page, email: string) {
  await page.getByLabel('이메일').fill(email);
  await page.getByRole('checkbox', { name: '전체 동의' }).check();
  await page.getByRole('button', { name: '코드 받기' }).click();
  const codeInput = page.getByLabel('메일로 받은 6자리 코드');
  await expect(codeInput).toBeVisible();
  await codeInput.fill(await lastLoginCode(page.request, email));
}
