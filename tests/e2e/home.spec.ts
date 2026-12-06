import { expect, test } from '@playwright/test';

test.describe('첫 화면', () => {
  test('서버 연결 정상이 보인다', async ({ page }) => {
    // 실행
    await page.goto('/');

    // 확인
    await expect(page.getByText('서버 연결 정상')).toBeVisible();
  });

  test('없는 화면 주소를 직접 열면 앱이 뜨고 "페이지를 찾을 수 없어요"를 보여준다', async ({
    page,
  }) => {
    // 실행
    await page.goto('/s/no-such-studio');

    // 확인
    await expect(page.getByRole('heading', { name: '페이지를 찾을 수 없어요' })).toBeVisible();
  });

  test('없는 API 주소는 화면이 아니라 Problem Details를 준다', async ({ request }) => {
    // 실행
    const res = await request.get('/api/no-such-thing');

    // 확인
    expect(res.status()).toBe(404);
    expect(res.headers()['content-type']).toContain('application/problem+json');
  });
});
