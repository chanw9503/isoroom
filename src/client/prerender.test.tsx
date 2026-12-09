import { describe, expect, it } from 'vitest';

import { renderLandingHtml } from './prerender';

describe('랜딩 미리 그리기 (빌드 때)', () => {
  it('소개·방 안내·예약 방법 글이 HTML에 들어간다', async () => {
    // 실행
    const html = await renderLandingHtml();

    // 확인
    expect(html).toContain('연습실을 만들었어요');
    expect(html).toContain('골라 보세요');
    expect(html).toContain('예약은 세 번이면 끝나요');
    expect(html).toContain('여기서 열어요');
  });

  it('날짜와 빈 방 수는 넣지 않고 불러오는 중으로 둔다', async () => {
    // 실행
    const html = await renderLandingHtml();

    // 확인
    expect(html).toContain('빈 방 불러오는 중');
    expect(html).not.toMatch(/\d+월 \d+일/);
    expect(html).not.toContain('빈 방 0개');
    expect(html).not.toMatch(/(오늘|내일) 비어 있는 방/);
  });
});
