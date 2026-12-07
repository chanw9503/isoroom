import { describe, expect, it } from 'vitest';

import base from './index.css?raw';
import css from './tokens.css?raw';

// 화면 결정: docs/adr/0023-quiet-screens-one-3d-room.md. 누가 색을 바꿔 대비가 떨어지면 여기서 실패한다.

/** tokens.css에서 `--color-<name>: #rrggbb;` 값을 읽는다. */
function color(name: string): string {
  const match = new RegExp(`--color-${name}:\\s*(#[0-9a-fA-F]{6})\\s*;`).exec(css);
  if (!match?.[1]) throw new Error(`tokens.css에 --color-${name}이 없습니다`);
  return match[1];
}

/** WCAG 2 상대 휘도 대비. */
function contrast(foreground: string, background: string): number {
  const luminance = (hex: string) => {
    const [r, g, b] = [1, 3, 5].map((i) => {
      const c = Number.parseInt(hex.slice(i, i + 2), 16) / 255;
      return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    }) as [number, number, number];
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const [light, dark] = [luminance(foreground), luminance(background)].sort((a, b) => b - a) as [
    number,
    number,
  ];
  return (light + 0.05) / (dark + 0.05);
}

const TEXT = 4.5;
const NON_TEXT = 3;

describe('브랜드 색 대비', () => {
  it.each([
    ['ink', 'paper'],
    ['ink', 'surface'],
    ['ink-sub', 'paper'],
    ['ink-sub', 'surface'],
    ['ink-muted', 'paper'],
    ['ink-muted', 'surface'],
    ['on-ink', 'ink'],
    ['danger', 'paper'],
    ['danger', 'surface'],
    ['ink', 'glow'],
  ])('%s 글자는 %s 위에서 4.5:1 이상이다', (foreground, background) => {
    // 확인
    expect(contrast(color(foreground), color(background))).toBeGreaterThanOrEqual(TEXT);
  });

  it.each([
    ['status-open-ink', 'paper'],
    ['status-held-ink', 'status-held-bg'],
    ['status-busy-ink', 'status-busy-bg'],
  ])('예약 상태 글자 %s는 %s 위에서 4.5:1 이상이다', (foreground, background) => {
    // 확인
    expect(contrast(color(foreground), color(background))).toBeGreaterThanOrEqual(TEXT);
  });

  it.each([['paper'], ['surface']])('입력칸 밑줄은 %s 위에서 3:1 이상이다', (background) => {
    // 확인
    expect(contrast(color('field-border'), color(background))).toBeGreaterThanOrEqual(NON_TEXT);
  });

  it.each([['paper'], ['card']])(
    '테두리로 구분하는 버튼의 테두리는 %s 위에서 3:1 이상이다 (ADR 32)',
    (background) => {
      // 확인
      expect(contrast(color('control-border'), color(background))).toBeGreaterThanOrEqual(NON_TEXT);
    },
  );

  it.each([
    ['stage-ink', 'stage-paper'],
    ['stage-sub', 'stage-paper'],
    ['stage-brass', 'stage-paper'],
    ['status-open-ink', 'stage-paper'],
    ['stage-paper', 'stage-ink'],
    ['stage-sub-on-ink', 'stage-ink'],
    ['stage-gold', 'stage-ink'],
    ['stage-paper', 'stage-night'],
    ['stage-glow', 'stage-night'],
  ])('랜딩 글자 %s는 %s 위에서 4.5:1 이상이다 (ADR 35)', (foreground, background) => {
    // 확인
    expect(contrast(color(foreground), color(background))).toBeGreaterThanOrEqual(TEXT);
  });

  it('오크(재료색)는 글자 기준에 못 미치므로 글자 토큰으로 쓰지 않는다', () => {
    // 확인: 이 값이 바뀌어 기준을 넘으면 ADR 23의 "따뜻한 색은 3D 방 안에만" 이유를 다시 본다
    expect(contrast(color('oak'), color('paper'))).toBeLessThan(TEXT);
  });
});

describe('글자 크기 이름', () => {
  it('글자 크기 토큰은 shadcn 색 이름(secondary 등)과 겹치지 않는다', () => {
    // 준비: text-secondary 처럼 같은 이름이면 Tailwind가 크기와 색을 한꺼번에 바꾼다
    const colorNames = [...css.matchAll(/--color-([a-z-]+):/g)].map((m) => m[1]);
    const sizeNames = [...css.matchAll(/--text-([a-z-]+):/g)]
      .map((m) => m[1])
      .filter((name) => !name?.includes('--'));

    // 확인
    expect(sizeNames.filter((name) => colorNames.includes(name))).toEqual([]);
  });
});

describe('한글 줄바꿈', () => {
  it('바탕 글자는 단어 중간에서 줄을 바꾸지 않는다', () => {
    // 확인
    expect(base).toMatch(/word-break:\s*keep-all/);
  });
});
