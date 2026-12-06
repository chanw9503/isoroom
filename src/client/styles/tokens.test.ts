import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

// 브랜드 결정: docs/adr/0022-brand-oak-hall.md. 누가 색을 바꿔 대비가 떨어지면 여기서 실패한다.
const css = readFileSync(join(import.meta.dirname, 'tokens.css'), 'utf8');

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
    ['ink', 'card'],
    ['ink-muted', 'paper'],
    ['ink-muted', 'card'],
    ['on-ink', 'ink'],
    ['oak-deep', 'paper'],
    ['oak-deep', 'card'],
    ['danger', 'paper'],
    ['danger', 'card'],
    ['ink', 'glow'],
  ])('%s 글자는 %s 위에서 4.5:1 이상이다', (foreground, background) => {
    // 확인
    expect(contrast(color(foreground), color(background))).toBeGreaterThanOrEqual(TEXT);
  });

  it.each([
    ['status-open-ink', 'card'],
    ['status-held-ink', 'status-held-bg'],
    ['status-busy-ink', 'status-busy-bg'],
    ['status-busy-ink', 'status-busy-hatch'],
  ])('예약 상태 글자 %s는 %s 위에서 4.5:1 이상이다', (foreground, background) => {
    // 확인
    expect(contrast(color(foreground), color(background))).toBeGreaterThanOrEqual(TEXT);
  });

  it('입력칸 테두리는 바탕 위에서 3:1 이상이다', () => {
    // 확인
    expect(contrast(color('field-border'), color('paper'))).toBeGreaterThanOrEqual(NON_TEXT);
  });

  it('오크(재료색)는 글자 기준에 못 미치므로 글자 토큰으로 쓰지 않는다', () => {
    // 확인: 이 값이 바뀌어 기준을 넘으면 ADR 22의 "오크는 재료로만" 이유를 다시 본다
    expect(contrast(color('oak'), color('paper'))).toBeLessThan(TEXT);
  });
});
