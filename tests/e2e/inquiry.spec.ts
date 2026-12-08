import { expect, test } from '@playwright/test';

// 로컬 DB의 리앙 스튜디오 아트홀로 문의를 보내 접수 화면까지 간다.
// 봇 검사 화면 스크립트는 가짜로 바꾼다 (booking.spec.ts와 같은 방식).

const HALL = 'lien-musicstudio_hall';

const FAKE_TURNSTILE = `
window.turnstile = {
  render: function (_el, options) { window.__turnstileCallback = options.callback; return 'w1'; },
  execute: function () { setTimeout(function () { window.__turnstileCallback('XXXX.DUMMY.TOKEN.XXXX'); }, 0); },
  reset: function () {},
  remove: function () {},
};`;

const randomDigits = (length: number) =>
  Array.from({ length }, () => Math.floor(Math.random() * 10)).join('');

test.describe('아트홀 문의', () => {
  test('2시간을 골라 목적·인원·연락처를 적어 보내면 접수 화면이 나온다', async ({ page }) => {
    // 준비: 이번 주 날짜 줄에서 모레 이후 하루, 처음 빈 시간부터 2시간
    await page.route('https://challenges.cloudflare.com/turnstile/**', (route) =>
      route.fulfill({ contentType: 'text/javascript', body: FAKE_TURNSTILE }),
    );
    await page.goto(`/rooms/${HALL}/time`);
    await page
      .getByRole('button', { name: /요일$/ })
      .nth(2 + Math.floor(Math.random() * 5))
      .click();
    const grid = page.getByRole('group', { name: '시간칸' });
    await grid.getByRole('button', { disabled: false }).first().click();
    const from = Number(/from=(\d+)/.exec(page.url())?.[1]);
    await grid.getByRole('button', { name: `${from + 1}:00`, exact: true }).click();
    await page.getByRole('button', { name: '2시간 문의하기' }).click();

    // 실행
    await page.getByLabel('이용 목적').fill('피아노 독주회 리허설');
    await page.getByLabel('인원').fill('20');
    await page.getByLabel('이름').fill('테스트');
    await page.getByLabel('연락처').fill(`010-${randomDigits(4)}-${randomDigits(4)}`);
    await page.getByLabel('이메일').fill(`e2e-${randomDigits(8)}@example.com`);
    await page.getByRole('checkbox', { name: '전체 동의' }).check();
    await page.getByRole('button', { name: '문의 보내기' }).click();

    // 확인
    await expect(page.getByRole('heading', { name: '문의를 보냈어요' })).toBeVisible();
    await expect(page.getByRole('region', { name: '보낸 문의' }).getByText('20명')).toBeVisible();
  });
});
