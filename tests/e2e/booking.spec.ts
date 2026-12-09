import { expect, test, type Page } from '@playwright/test';

import { newGuestEmail, randomDigits, signInOnPage } from './support/login';

// 로컬 DB의 리앙 스튜디오(seed/lien-musicstudio.json)로 예약 신청부터 입금 안내까지 한 바퀴 돈다.
// 봇 검사 화면 스크립트는 가짜로 바꾼다 (외부 스크립트에 기대지 않으려고). 서버는 공개 테스트 비밀 키로 검사한다.
// 여러 기기가 동시에 돌아도 겹치지 않게 기기마다 다른 방, 실행마다 다른 날짜·연락처를 쓴다.

const ROOM_BY_PROJECT: Record<string, { id: string; name: string }> = {
  'mobile-safari': { id: 'lien-musicstudio_piano-2', name: '피아노 2' },
  'mobile-chrome': { id: 'lien-musicstudio_orchestra-b', name: '관현악 B' },
  desktop: { id: 'lien-musicstudio_grand', name: '그랜드룸' },
};

const FAKE_TURNSTILE = `
window.turnstile = {
  render: function (_el, options) { window.__turnstileCallback = options.callback; return 'w1'; },
  execute: function () { setTimeout(function () { window.__turnstileCallback('XXXX.DUMMY.TOKEN.XXXX'); }, 0); },
  reset: function () {},
  remove: function () {},
};`;

/** 이번 주 날짜 줄에서 모레~엿새 뒤 중 하나를 고르고 그 날짜를 돌려준다 */
async function pickLaterDay(page: Page): Promise<string> {
  await page
    .getByRole('button', { name: /요일$/ })
    .nth(2 + Math.floor(Math.random() * 5))
    .click();
  await expect(page).toHaveURL(/date=\d{4}-\d{2}-\d{2}/);
  return /date=([\d-]+)/.exec(page.url())?.[1] ?? '';
}

async function pickFirstFreeHour(page: Page) {
  const grid = page.getByRole('group', { name: '시간칸' });
  await grid.getByRole('button', { disabled: false }).first().click();
  await page.getByRole('button', { name: '1시간 예약하기' }).click();
}

test.describe('로그인 전 손님의 예약', () => {
  // 이 묶음만 로그인 쿠키 없이 시작한다
  test.use({ storageState: { cookies: [], origins: [] } });

  test('시간을 고르고 메일 코드로 로그인한 뒤 예약자 정보를 적어 신청하면 입금 안내가 나오고, 링크를 다시 열어도 보인다', async ({
    page,
  }, testInfo) => {
    // 준비
    const room = ROOM_BY_PROJECT[testInfo.project.name] ?? ROOM_BY_PROJECT.desktop!;
    await page.route('https://challenges.cloudflare.com/turnstile/**', (route) =>
      route.fulfill({ contentType: 'text/javascript', body: FAKE_TURNSTILE }),
    );
    await page.goto(`/rooms/${room.id}/time`);
    const date = await pickLaterDay(page);
    await pickFirstFreeHour(page);

    // 실행: 로그인 (로컬 메일함에서 코드를 읽는다)
    const email = newGuestEmail();
    await expect(
      page.getByRole('heading', { name: '이메일로 시작하고 예약을 이어 가요' }),
    ).toBeVisible();
    await signInOnPage(page, email);
    await expect(page.getByText(`${email} 으로 예약해요`)).toBeVisible();

    // 실행: 예약 신청
    await expect(page.getByRole('heading', { name: '누구 이름으로 예약할까요?' })).toBeVisible();
    await page.getByLabel('입금자명').fill('테스트');
    await page.getByLabel('연락처').fill(`010-${randomDigits(4)}-${randomDigits(4)}`);
    await page.getByLabel('이메일').fill(`e2e-${randomDigits(8)}@example.com`);
    await page.getByRole('checkbox', { name: '전체 동의' }).check();
    await page.getByRole('button', { name: '예약 신청하기' }).click();

    // 확인: 입금 안내
    await expect(page).toHaveURL(/\/b\/\d{8}#t=.+/);
    await expect(page.getByRole('heading', { name: /원을 입금해 주세요$/ })).toBeVisible();
    await expect(page.getByRole('region', { name: '입금 정보' })).toBeVisible();
    const card = page.getByRole('region', { name: '예약 정보' });
    await expect(card.getByText(room.name, { exact: true })).toBeVisible();
    await expect(card.getByText('입금 대기')).toBeVisible();

    // 확인: 주소를 다시 열어도 같은 예약이 보인다
    await page.reload();
    await expect(page.getByRole('heading', { name: /원을 입금해 주세요$/ })).toBeVisible();

    // 확인: 내 예약(로그인한 계정의 다가오는 예약)에서 이 예약을 다시 열 수 있다
    const bookingUrl = page.url();
    await page.goto('/rooms');
    await page.getByRole('link', { name: '내 예약' }).click();
    await page
      .getByRole('list', { name: '다가오는 예약' })
      .getByRole('link', { name: new RegExp(room.name) })
      .first()
      .click();
    await expect(page).toHaveURL(bookingUrl);
    await expect(page.getByRole('heading', { name: /원을 입금해 주세요$/ })).toBeVisible();

    // 확인: 시간 고르기로 돌아가면 그 시간이 예약 중으로 보인다
    await page.goto(`/rooms/${room.id}/time?date=${date}`);
    await expect(
      page
        .getByRole('group', { name: '시간칸' })
        .getByRole('button', { name: /예약 중$/ })
        .first(),
    ).toBeVisible();
  });
});

test.describe('예약 신청과 입금 확인', () => {
  test('손님이 신청한 예약을 사장님이 입금 확인하면 손님 화면이 "확정"이 된다', async ({
    page,
  }, testInfo) => {
    // 준비: 손님이 신청한다 (로컬·CI는 사장님 화면 인증을 건너뛴다, ADR 31)
    const room = ROOM_BY_PROJECT[testInfo.project.name] ?? ROOM_BY_PROJECT.desktop!;
    await page.route('https://challenges.cloudflare.com/turnstile/**', (route) =>
      route.fulfill({ contentType: 'text/javascript', body: FAKE_TURNSTILE }),
    );
    const last4 = randomDigits(4);
    await page.goto(`/rooms/${room.id}/time`);
    await pickLaterDay(page);
    await pickFirstFreeHour(page);
    await page.getByLabel('입금자명').fill('확인손님');
    await page.getByLabel('연락처').fill(`010-${randomDigits(4)}-${last4}`);
    await page.getByLabel('이메일').fill(`e2e-${randomDigits(8)}@example.com`);
    await page.getByRole('checkbox', { name: '전체 동의' }).check();
    await page.getByRole('button', { name: '예약 신청하기' }).click();
    await expect(page.getByRole('heading', { name: /원을 입금해 주세요$/ })).toBeVisible();
    const bookingUrl = page.url();

    // 실행: 사장님이 입금 대기에서 연락처 끝 4자리로 찾아 입금을 확인한다
    await page.goto('/admin/pending');
    await page.getByRole('searchbox', { name: '이름 또는 연락처 끝 4자리' }).fill(last4);
    const list = page.getByRole('list', { name: '입금 대기 목록' });
    await expect(list.getByRole('listitem')).toHaveCount(1);
    await list.getByRole('button', { name: '입금 확인' }).click();
    await page
      .getByRole('alertdialog', { name: /입금을 확인했나요\?$/ })
      .getByRole('button', { name: '입금 확인' })
      .click();
    await expect(page.getByText(/님 예약을 확정했어요$/)).toBeVisible();

    // 확인: 손님 화면이 확정으로 바뀐다
    await page.goto(bookingUrl);
    await expect(page.getByRole('heading', { name: '예약이 확정됐어요' })).toBeVisible();
  });
});
