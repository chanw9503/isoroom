import { expect, test } from '@playwright/test';

// 로컬·CI는 .dev.vars의 ADMIN_AUTH_BYPASS=local로 사장님 화면에 들어간다 (내 컴퓨터 주소일 때만, ADR 31)

test.describe('사장님 화면', () => {
  test('예약 확인이 열리고, 메뉴로 다른 화면에 갔다가 돌아올 수 있다', async ({ page }) => {
    // 준비
    await page.goto('/admin');
    const menu = page.getByRole('navigation', { name: '사장님 메뉴' });

    // 확인: 폰·PC 모두 방 × 시간 예약판 (ADR 33). 폰은 옆으로 밀어 보고, 예약 넣기 버튼은 메뉴가 아니라 화면 위에 있다
    await expect(page.getByRole('heading', { name: '예약', level: 1 })).toBeAttached();
    await expect(page.getByRole('grid', { name: /방별 시간표/ })).toBeVisible();
    await expect(page.getByRole('main').getByRole('button', { name: '예약 넣기' })).toBeVisible();
    await expect(menu.getByRole('button')).toHaveCount(0);

    // 실행: 입금 대기로 갔다가 예약으로 돌아온다
    await menu.getByRole('link', { name: '입금 대기' }).click();
    await expect(page.getByRole('heading', { name: '입금 대기', level: 1 })).toBeVisible();
    await menu.getByRole('link', { name: '예약' }).click();

    // 확인
    await expect(page).toHaveURL(/\/admin\/?(\?.*)?$/);
    await expect(page.getByRole('heading', { name: '예약', level: 1 })).toBeVisible();
  });
});

// 여러 기기가 동시에 돌아도 겹치지 않게 기기마다 다른 방을 쓴다 (손님 예약 흐름과 같은 방, 날짜는 실행마다 다르게)
const QUICK_ROOM_BY_PROJECT: Record<string, { id: string; name: string }> = {
  'mobile-safari': { id: 'lien-musicstudio_piano-2', name: '피아노 2' },
  'mobile-chrome': { id: 'lien-musicstudio_orchestra-b', name: '관현악 B' },
  desktop: { id: 'lien-musicstudio_grand', name: '그랜드룸' },
};

test.describe('사장님 빠른 입력', () => {
  test('예약판 빈 칸에서 저장한 시간은 판에 막대로 생기고, 손님 화면에서 "예약됨"으로 막힌다', async ({
    page,
    isMobile,
  }, testInfo) => {
    // 준비: 2~11일 뒤 하루의 예약판, 이 기기의 방
    const room = QUICK_ROOM_BY_PROJECT[testInfo.project.name] ?? QUICK_ROOM_BY_PROJECT.desktop!;
    await page.goto('/admin');
    const days = 2 + Math.floor(Math.random() * 10);
    for (let i = 0; i < days; i += 1) {
      await page.getByRole('button', { name: '다음 날' }).click();
    }
    const grid = page.getByRole('grid', { name: /방별 시간표/ });
    const free = grid.getByRole('gridcell', {
      name: new RegExp(`^${room.name} \\d\\d:00 비어 있음`),
    });
    const first = free.first();
    const firstHour = Number((await first.getAttribute('aria-label'))?.match(/(\d\d):00/)?.[1]);
    const next = grid.getByRole('gridcell', {
      name: `${room.name} ${String(firstHour + 1).padStart(2, '0')}:00 비어 있음`,
    });

    // 실행: PC는 다음 칸까지 끌고(비어 있으면), 폰은 누른다
    if (!isMobile && (await next.count()) === 1) {
      await first.hover();
      await page.mouse.down();
      await next.hover();
      await page.mouse.up();
    } else {
      await first.click();
    }
    const dialog = page.getByRole('dialog', { name: new RegExp(`^예약 넣기: ${room.name}`) });
    await expect(dialog).toBeVisible();
    const saved = page.waitForRequest(
      (request) => request.method() === 'POST' && request.url().endsWith('/api/admin/bookings'),
    );
    await dialog.getByRole('button', { name: '저장' }).click();
    const body = (await saved).postDataJSON() as { date: string; hours: number[] };
    await expect(page.getByText(/저장했어요$/)).toBeVisible();
    const hour = String(body.hours[0]).padStart(2, '0');

    // 확인: 판에 막대가 생긴다
    await expect(
      grid.getByRole('gridcell', { name: new RegExp(`^${room.name} ${hour}:00 확정`) }),
    ).toBeVisible();

    // 확인: 손님 시간 고르기에서 그 칸이 예약됨
    await page.goto(`/rooms/${room.id}/time?date=${body.date}`);
    await expect(
      page
        .getByRole('group', { name: '시간칸' })
        .getByRole('button', { name: `${hour}:00 예약됨` }),
    ).toBeVisible();
  });
});

// 아트홀 승인 흐름: 기기마다 다른 날짜를 써서 동시에 돌아도 같은 칸을 두고 다투지 않게 한다
const HALL = 'lien-musicstudio_hall';
const HALL_DAY_BY_PROJECT: Record<string, number> = {
  'mobile-chrome': 2,
  'mobile-safari': 3,
  desktop: 4,
};

const FAKE_TURNSTILE = `
window.turnstile = {
  render: function (_el, options) { window.__turnstileCallback = options.callback; return 'w1'; },
  execute: function () { setTimeout(function () { window.__turnstileCallback('XXXX.DUMMY.TOKEN.XXXX'); }, 0); },
  reset: function () {},
  remove: function () {},
};`;

const randomDigits = (length: number) =>
  Array.from({ length }, () => Math.floor(Math.random() * 10)).join('');

test.describe('사장님 아트홀 승인', () => {
  test('손님이 보낸 문의를 사장님이 승인하면 손님 화면에서 그 시간과 정리 시간이 막힌다', async ({
    page,
  }, testInfo) => {
    // 준비: 손님이 아트홀 2시간을 문의한다
    await page.route('https://challenges.cloudflare.com/turnstile/**', (route) =>
      route.fulfill({ contentType: 'text/javascript', body: FAKE_TURNSTILE }),
    );
    const guestName = `승인${randomDigits(4)}`;
    await page.goto(`/rooms/${HALL}/time`);
    await page
      .getByRole('button', { name: /요일$/ })
      .nth(HALL_DAY_BY_PROJECT[testInfo.project.name] ?? 4)
      .click();
    const grid = page.getByRole('group', { name: '시간칸' });
    // 고른 날짜의 칸이 다 그려질 때까지 기다린다
    await expect(grid).toHaveAttribute('aria-busy', 'false');
    await expect(grid.getByRole('button').first()).toBeVisible();
    // 2시간 + 정리 1시간이 들어가게, 빈 칸이 셋 이어지는 첫 자리를 고른다
    const free = await grid.getByRole('button', { disabled: false }).allTextContents();
    const hours = free.map((text) => Number(/(\d+):00/.exec(text)?.[1]));
    const from = hours.find((h) => hours.includes(h + 1) && hours.includes(h + 2));
    expect(from, '그날 아트홀에 3시간 이어진 빈 칸이 있어야 한다').toBeDefined();
    const start = String(from).padStart(2, '0');
    const next = String(Number(from) + 1).padStart(2, '0');
    await grid.getByRole('button', { name: `${start}:00`, exact: true }).click();
    await grid.getByRole('button', { name: `${next}:00`, exact: true }).click();
    const date = /date=([\d-]+)/.exec(page.url())?.[1];
    await page.getByRole('button', { name: '2시간 문의하기' }).click();
    await page.getByLabel('이용 목적').fill('승인 흐름 확인');
    await page.getByLabel('인원').fill('10');
    await page.getByLabel('이름').fill(guestName);
    await page.getByLabel('연락처').fill(`010-${randomDigits(4)}-${randomDigits(4)}`);
    await page.getByLabel('이메일').fill(`e2e-${randomDigits(8)}@example.com`);
    await page.getByRole('checkbox', { name: '전체 동의' }).check();
    await page.getByRole('button', { name: '문의 보내기' }).click();
    await expect(page.getByRole('heading', { name: '문의를 보냈어요' })).toBeVisible();

    // 실행: 사장님이 그 문의를 열어 희망값 그대로 승인한다
    await page.goto('/admin/inquiries');
    await page
      .getByRole('list', { name: '아트홀 문의 목록' })
      .getByRole('link', { name: new RegExp(guestName) })
      .click();
    await page.getByRole('button', { name: /^승인 · / }).click();
    await expect(page.getByRole('heading', { name: '승인했어요' })).toBeVisible();

    // 확인: 손님 화면에서 고른 시간은 입금 대기("예약 중"), 끝난 뒤 정리 시간도 막힌다
    await page.goto(`/rooms/${HALL}/time?date=${date}`);
    const after = page.getByRole('group', { name: '시간칸' });
    await expect(after.getByRole('button', { name: `${start}:00 예약 중` })).toBeVisible();
    await expect(after.getByRole('button', { name: `${next}:00 예약 중` })).toBeVisible();
    const cleanup = String(Number(from) + 2).padStart(2, '0');
    await expect(after.getByRole('button', { name: new RegExp(`^${cleanup}:00 `) })).toBeDisabled();
  });
});
