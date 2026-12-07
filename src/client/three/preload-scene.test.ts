import { describe, expect, it } from 'vitest';

import { shouldPreloadScene } from './preload-scene';

describe('3D 코드 미리 받기', () => {
  it('3D를 쓸 수 있는 기기면 미리 받는다', () => {
    // 실행·확인
    expect(shouldPreloadScene({ hasWebgl2: true, saveData: false })).toBe(true);
  });

  it('데이터 절약 모드면 미리 받지 않는다 (손님이 "3D로 보기"를 누를 때 받는다)', () => {
    // 실행·확인
    expect(shouldPreloadScene({ hasWebgl2: true, saveData: true })).toBe(false);
  });

  it('WebGL2가 없는 기기는 어차피 2D라 받지 않는다', () => {
    // 실행·확인
    expect(shouldPreloadScene({ hasWebgl2: false, saveData: false })).toBe(false);
  });
});
