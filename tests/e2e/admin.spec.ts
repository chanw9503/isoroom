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
