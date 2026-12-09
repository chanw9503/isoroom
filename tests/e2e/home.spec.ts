import { expect, test } from '@playwright/test';

test.describe('첫 화면', () => {
  // 임시 첫 화면의 "서버 연결 정상" 글자는 층 지도로 바뀌었다 (ADR 25, 이슈 #41).
  // 서버 연결은 API로 직접 확인하고, 화면은 층 지도에서 방 보기로 가는 흐름을 확인한다.
  test('서버 상태 API가 정상이다', async ({ request }) => {
    // 실행
    const res = await request.get('/api/health');

    // 확인
    expect(res.status()).toBe(200);
    expect(await res.json()).toEqual({ status: 'ok' });
  });

  test('층 지도에서 날짜·시간을 바꾸고 방을 고르면 그 날짜·시간으로 방 보기 주소로 간다', async ({
    page,
    isMobile,
  }) => {
    // 준비: 처음 보기는 사진 목록이라 배치(층 지도) 보기로 연다 (ADR 39)
    await page.goto('/rooms?view=map');
    await page.getByRole('button', { name: /날짜와 시간 바꾸기/ }).click();
    const sheet = page.getByRole('dialog', { name: '언제 연습할까요?' });

    // 실행: 내일(날짜 줄 두 번째)의 처음 누를 수 있는 시간을 고르고, 아트홀을 누른다.
    // 폰은 방이 골라지기만 하므로 아래 예약 바의 "방 보기"를 한 번 더 누른다.
    await sheet.getByRole('button', { name: /요일$/ }).nth(1).click();
    await sheet
      .getByRole('group', { name: '시작 시간' })
      .getByRole('button', { disabled: false })
      .first()
      .click();
    await expect(sheet).toBeHidden();
    await page.getByLabel(/^아트홀, 문의 후 예약/).click();
    if (isMobile) {
      await page
        .getByRole('region', { name: '고른 방 예약' })
        .getByRole('link', { name: '방 보기' })
        .click();
    }

    // 확인: 폰은 방 보기, PC는 방 보기와 시간 고르기가 한 화면인 주소로 간다
    await expect(page).toHaveURL(
      /\/rooms\/[^/?]+(\/time)?\?date=\d{4}-\d{2}-\d{2}&(hour|from)=\d+/,
    );
    await expect(page.getByRole('heading', { name: '아트홀' })).toBeVisible();
  });

  test('업체 소개, 날짜·시간 버튼, 방 사진 목록, 이렇게 예약해요가 위에서부터 이 순서로 보인다', async ({
    page,
  }) => {
    // 실행
    await page.goto('/rooms');

    // 확인
    const parts = [
      page.getByRole('heading', { level: 1, name: '리앙 스튜디오' }),
      page.getByRole('button', { name: /날짜와 시간 바꾸기/ }),
      page.getByRole('list', { name: '방 목록' }),
      page.getByRole('heading', { name: '이렇게 예약해요' }),
    ];
    const tops: number[] = [];
    for (const part of parts) {
      await expect(part).toBeVisible();
      tops.push((await part.boundingBox())?.y ?? Number.NaN);
    }
    expect(tops).toEqual([...tops].sort((a, b) => a - b));
  });

  test('사진 목록에서 빈 방의 예약 버튼을 누르면 그 방 시간 고르기로 간다', async ({ page }) => {
    // 준비
    await page.goto('/rooms');
    const list = page.getByRole('list', { name: '방 목록' });

    // 실행
    await list
      .getByRole('link', { name: /부터 예약하기$/ })
      .first()
      .click();

    // 확인
    await expect(page).toHaveURL(/\/rooms\/[^/?]+\/time\?date=\d{4}-\d{2}-\d{2}&from=\d+/);
  });

  test('첫 주소는 랜딩이고, "빈 시간 보기"를 누르면 예약 목록으로 간다', async ({ page }) => {
    // 준비
    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1, name: '연습도 무대처럼' })).toBeVisible();

    // 실행
    await page.getByRole('link', { name: '빈 시간 보기' }).click();

    // 확인
    await expect(page).toHaveURL(/\/rooms$/);
    await expect(page.getByRole('list', { name: '방 목록' })).toBeVisible();
  });

  test('예전 예약 목록 링크(/?view=map)는 같은 조건으로 /rooms로 넘어간다', async ({ page }) => {
    // 실행
    await page.goto('/?view=map');

    // 확인
    await expect(page).toHaveURL(/\/rooms\?view=map$/);
    await expect(page.getByRole('button', { name: '배치', pressed: true })).toBeVisible();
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
