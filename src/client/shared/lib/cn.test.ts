import { describe, expect, it } from 'vitest';

import css from '../../styles/tokens.css?raw';
import { cn, FONT_SIZE_NAMES } from './cn';

describe('클래스 합치기', () => {
  it('우리 글자 크기와 글자 색을 함께 쓰면 둘 다 남는다', () => {
    // 실행
    const merged = cn('text-danger', 'text-body');

    // 확인
    expect(merged.split(' ')).toEqual(['text-danger', 'text-body']);
  });

  it('우리 글자 크기끼리는 나중 것만 남는다', () => {
    // 실행
    const merged = cn('text-body', 'text-small');

    // 확인
    expect(merged).toBe('text-small');
  });

  it('글자 크기 이름 목록이 tokens.css와 같다', () => {
    // 준비
    const fromTokens = [...css.matchAll(/--text-([a-z-]+):/g)]
      .map((m) => m[1])
      .filter((name) => !name?.includes('--'));

    // 확인
    expect([...FONT_SIZE_NAMES].sort()).toEqual(fromTokens.sort());
  });
});
