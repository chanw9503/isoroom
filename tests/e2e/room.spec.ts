import { expect, test } from '@playwright/test';

// 로컬 DB의 리앙 스튜디오(seed/lien-musicstudio.json)를 쓴다. 날짜는 "오늘 기준 내일"처럼 상대적으로 고른다.

test.describe('방 보기와 시간 고르기', () => {
  test('층 지도에서 방을 골라 시간을 고르면 고른 시간이 주소에 남는다', async ({
    page,
    isMobile,
  }) => {
    // 준비: 층 지도에서 내일의 처음 누를 수 있는 시간을 고른다
    await page.goto('/rooms');
    await page.getByRole('button', { name: /날짜와 시간 바꾸기/ }).click();
    const sheet = page.getByRole('dialog', { name: '언제 연습할까요?' });
    await sheet.getByRole('button', { name: /요일$/ }).nth(1).click();
    await sheet
      .getByRole('group', { name: '시작 시간' })
      .getByRole('button', { disabled: false })
      .first()
      .click();
    await expect(sheet).toBeHidden();

    // 실행: 피아노 1 → (폰은 "시간 고르기") → 이어지는 다음 칸까지 고른다
    await page.getByRole('link', { name: /^피아노 1,/ }).click();
    if (isMobile) {
      await expect(page.getByRole('heading', { name: '피아노 1' })).toBeVisible();
      await page.getByRole('link', { name: '시간 고르기' }).click();
    }
    const grid = page.getByRole('group', { name: '시간칸' });
    const first = grid.getByRole('button', { pressed: true });
    await expect(first).toBeVisible();
    const from = Number(/from=(\d+)/.exec(page.url())?.[1]);
    await grid.getByRole('button', { name: `${from + 1}:00`, exact: true }).click();

    // 확인
    await expect(page).toHaveURL(
      new RegExp(`/rooms/[^/?]+/time\\?date=[\\d-]+&from=${from}&to=${from + 2}`),
    );
    await expect(page.getByRole('button', { name: '2시간 예약하기' })).toBeEnabled();
  });
});
