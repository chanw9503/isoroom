import { expect, test } from '@playwright/test';

// 기준: 누르는 것은 모두 44px 이상 (docs/adr/0023-quiet-screens-one-3d-room.md, 이슈 #29).
const TOUCH_MIN = 44;

test.describe('버튼 크기', () => {
  test('없는 화면의 "처음으로" 버튼은 높이가 44px 이상이다', async ({ page }) => {
    // 준비
    await page.goto('/s/no-such-studio');

    // 실행
    const box = await page.getByRole('link', { name: '처음으로' }).boundingBox();

    // 확인
    expect(box?.height ?? 0).toBeGreaterThanOrEqual(TOUCH_MIN);
  });
});
