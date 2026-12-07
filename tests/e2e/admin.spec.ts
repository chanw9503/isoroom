import { expect, test } from '@playwright/test';

// 로컬·CI는 .dev.vars의 ADMIN_AUTH_BYPASS=local로 사장님 화면에 들어간다 (내 컴퓨터 주소일 때만, ADR 31)

test.describe('사장님 화면', () => {
  test('예약 확인이 열리고, 메뉴로 다른 화면에 갔다가 돌아올 수 있다', async ({
    page,
    isMobile,
  }) => {
    // 준비
    await page.goto('/admin');
    const menu = page.getByRole('navigation', { name: '사장님 메뉴' });

    // 확인: 폰은 그날 목록(주 띠), PC는 주간 표
    await expect(page.getByRole('heading', { name: '예약', level: 1 })).toBeVisible();
    if (isMobile) {
      await expect(page.getByRole('button', { name: /요일$/ }).first()).toBeVisible();
    } else {
      await expect(page.getByRole('table')).toBeVisible();
    }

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
  'mobile-safari': { id: 'sample-studio_piano-2', name: '피아노 2' },
  'mobile-chrome': { id: 'sample-studio_orchestra-b', name: '관현악 B' },
  desktop: { id: 'sample-studio_grand', name: '그랜드룸' },
};

test.describe('사장님 빠른 입력', () => {
  test('빠른 입력으로 저장한 시간은 손님 화면에서 "예약됨"으로 막힌다', async ({
    page,
  }, testInfo) => {
    // 준비: 메뉴의 빠른 입력으로 창을 연다
    const room = QUICK_ROOM_BY_PROJECT[testInfo.project.name] ?? QUICK_ROOM_BY_PROJECT.desktop!;
    await page.goto('/admin');
    await page
      .getByRole('navigation', { name: '사장님 메뉴' })
      .getByRole('button', { name: '빠른 입력' })
      .click();
    const dialog = page.getByRole('dialog', { name: '빠른 입력' });

    // 실행: 2~11일 뒤 하루, 이 기기의 방, 첫 빈 칸을 골라 저장한다
    await dialog.getByRole('radio', { name: '다른 날' }).click();
    await dialog
      .getByRole('button', { disabled: false, name: /요일$/ })
      .nth(2 + Math.floor(Math.random() * 10))
      .click();
    await dialog.getByRole('radio', { name: new RegExp(`^${room.name}`) }).click();
    await dialog.locator('button[aria-pressed="false"]').first().click();
    const saved = page.waitForRequest(
      (request) => request.method() === 'POST' && request.url().endsWith('/api/admin/bookings'),
    );
    await dialog.getByRole('button', { name: '확정으로 저장' }).click();
    const body = (await saved).postDataJSON() as { date: string; hours: number[] };
    await expect(page.getByText(/저장했어요$/)).toBeVisible();

    // 확인: 손님 시간 고르기에서 그 칸이 예약됨
    const hour = String(body.hours[0]).padStart(2, '0');
    await page.goto(`/rooms/${room.id}/time?date=${body.date}`);
    await expect(
      page
        .getByRole('group', { name: '시간칸' })
        .getByRole('button', { name: `${hour}:00 예약됨` }),
    ).toBeVisible();
  });
});
