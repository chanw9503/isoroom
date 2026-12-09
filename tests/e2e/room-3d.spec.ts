import { expect, test, type Page } from '@playwright/test';

// 방 보기 3D (M3). 로컬 DB의 리앙 스튜디오(seed/lien-musicstudio.json)를 쓴다.
// 봇 검사 화면 스크립트는 가짜로 바꾼다 (booking.spec.ts와 같은 방법).

const FAKE_TURNSTILE = `
window.turnstile = {
  render: function (_el, options) { window.__turnstileCallback = options.callback; return 'w1'; },
  execute: function () { setTimeout(function () { window.__turnstileCallback('XXXX.DUMMY.TOKEN.XXXX'); }, 0); },
  reset: function () {},
  remove: function () {},
};`;

/** booking.spec.ts(피아노 2, 관현악 B, 그랜드룸)와 겹치지 않는 방 */
const ROOM_BY_PROJECT: Record<string, string> = {
  'mobile-safari': '피아노 1',
  'mobile-chrome': '관현악 A',
  desktop: '관현악 A',
};

const randomDigits = (length: number) =>
  Array.from({ length }, () => Math.floor(Math.random() * 10)).join('');

/** 방 보기(폰) 또는 시간 고르기(PC)에서 층 지도로 돌아간다 (주소를 새로 열지 않고 화면 안에서) */
async function backToMap(page: Page, isMobile: boolean) {
  if (isMobile) await page.getByRole('link', { name: '층 지도로' }).click();
  else await page.getByRole('link', { name: '층 지도', exact: true }).click();
  await expect(page.getByRole('link', { name: /^피아노 2,/ })).toBeVisible();
}

test.describe('3D 방 보기', () => {
  test('방 보기에서 다른 방으로 옮겨도 캔버스는 하나이고 다시 만들지 않는다', async ({
    page,
    isMobile,
  }) => {
    // 준비: 층 지도에서 피아노 1을 열고, 사진 위 "3D 배치"로 3D를 연다 (ADR 37: 사진이 먼저)
    await page.goto('/rooms');
    await page.getByRole('link', { name: /^피아노 1,/ }).click();
    await page.getByRole('button', { name: '3D 배치' }).click();
    const canvas = page.locator('canvas');
    await expect(canvas).toHaveCount(1);
    await canvas.evaluate((el) => {
      el.dataset.e2eFirst = 'yes';
    });

    // 실행: 층 지도로 돌아가 피아노 2를 연다
    await backToMap(page, isMobile);
    await page.getByRole('link', { name: /^피아노 2,/ }).click();
    await expect(page.getByRole('heading', { name: '피아노 2' })).toBeVisible();
    await page.getByRole('button', { name: '3D 배치' }).click();

    // 확인: 처음 만든 캔버스 하나가 새 방의 자리로 옮겨 왔다
    await expect(canvas).toHaveCount(1);
    await expect(canvas).toHaveAttribute('data-e2e-first', 'yes');
    await expect(
      page.getByRole('figure', { name: '피아노 2 3D 모형' }).locator('canvas'),
    ).toHaveCount(1);
  });

  test('층 지도(첫 화면)는 3D 캔버스를 만들지 않는다', async ({ page }) => {
    // 실행
    await page.goto('/rooms');
    await expect(page.getByRole('link', { name: /^피아노 1,/ })).toBeVisible();

    // 확인
    await expect(page.locator('canvas')).toHaveCount(0);
  });
});

test.describe('WebGL이 없는 브라우저', () => {
  test.beforeEach(async ({ page }) => {
    // WebGL을 못 쓰는 기기를 흉내 낸다
    await page.addInitScript(() => Reflect.deleteProperty(globalThis, 'WebGL2RenderingContext'));
    await page.route('https://challenges.cloudflare.com/turnstile/**', (route) =>
      route.fulfill({ contentType: 'text/javascript', body: FAKE_TURNSTILE }),
    );
  });

  test('방 사진이 보이고, 3D를 열어도 사진이 남으며, 예약 신청부터 입금 안내까지 된다', async ({
    page,
    isMobile,
  }, testInfo) => {
    // 준비: 다른 흐름 테스트와 겹치지 않게 기기마다 다른 방
    const roomName = ROOM_BY_PROJECT[testInfo.project.name] ?? '피아노 1';
    await page.goto('/rooms');
    await page.getByRole('link', { name: new RegExp(`^${roomName},`) }).click();
    // 사장님 사진이 없으면 예시 사진(sample-room-photos.ts)이 나온다. 첫 장이 대표
    const firstPhoto = page
      .getByRole('img', { name: new RegExp(`^${roomName} 예시 사진: `) })
      .first();
    await expect(firstPhoto).toBeVisible();
    // 3D를 못 쓰는 기기에서 "3D 배치"를 눌러도 사진 준비 중이 아니라 첫 사진이 남는다
    await page.getByRole('button', { name: '3D 배치' }).click();
    await expect(page.getByText('방 사진 준비 중')).toHaveCount(0);
    if (isMobile) await page.getByRole('link', { name: '시간 고르기' }).click();

    // 실행: 모레~엿새 뒤 중 하루의 첫 빈 시간을 신청한다
    await page
      .getByRole('button', { name: /요일$/ })
      .nth(2 + Math.floor(Math.random() * 5))
      .click();
    await page
      .getByRole('group', { name: '시간칸' })
      .getByRole('button', { disabled: false })
      .first()
      .click();
    await page.getByRole('button', { name: '1시간 예약하기' }).click();
    await page.getByLabel('입금자명').fill('테스트');
    await page.getByLabel('연락처').fill(`010-${randomDigits(4)}-${randomDigits(4)}`);
    await page.getByLabel('이메일').fill(`e2e-${randomDigits(8)}@example.com`);
    await page.getByRole('checkbox', { name: '전체 동의' }).check();
    await page.getByRole('button', { name: '예약 신청하기' }).click();

    // 확인: 3D 코드 없이 입금 안내까지 왔다
    await expect(page).toHaveURL(/\/b\/\d{8}#t=.+/);
    await expect(page.getByRole('heading', { name: /원을 입금해 주세요$/ })).toBeVisible();
    await expect(page.locator('canvas')).toHaveCount(0);
  });
});
