import { describe, expect, it } from 'vitest';

import { shouldPreloadScene } from './preload-scene';

describe('3D 코드 미리 받기', () => {
  it('3D를 쓸 수 있는 기기면 미리 받는다', () => {
    // 실행·확인
    expect(shouldPreloadScene({ hasWebgl2: true, saveData: false, effectiveType: '4g' })).toBe(
      true,
    );
  });

  it('데이터 절약 모드면 미리 받지 않는다 (손님이 "3D로 보기"를 누를 때 받는다)', () => {
    // 실행·확인
    expect(shouldPreloadScene({ hasWebgl2: true, saveData: true, effectiveType: '4g' })).toBe(
      false,
    );
  });

  it('WebGL2가 없는 기기는 어차피 2D라 받지 않는다', () => {
    // 실행·확인
    expect(shouldPreloadScene({ hasWebgl2: false, saveData: false, effectiveType: '4g' })).toBe(
      false,
    );
  });

  it('느린 회선(3G 이하)이면 첫 화면 사진·글꼴과 겹치지 않게 미리 받지 않는다', () => {
    // 실행·확인
    for (const effectiveType of ['slow-2g', '2g', '3g']) {
      expect(shouldPreloadScene({ hasWebgl2: true, saveData: false, effectiveType })).toBe(false);
    }
  });

  it('회선 정보를 알려 주지 않는 브라우저(사파리)는 미리 받는다', () => {
    // 실행·확인
    expect(shouldPreloadScene({ hasWebgl2: true, saveData: false, effectiveType: undefined })).toBe(
      true,
    );
  });
});
