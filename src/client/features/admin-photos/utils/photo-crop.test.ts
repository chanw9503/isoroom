import { describe, expect, it } from 'vitest';

import { cropAxisOf, cropRectOf, isTooSmall } from './photo-crop';

describe('사진 4:3 자르기', () => {
  it('가로로 긴 사진은 좌우를 잘라 가운데 4:3을 남긴다', () => {
    // 실행
    const rect = cropRectOf({ width: 4000, height: 2250 }, 'center');

    // 확인
    expect(rect).toEqual({ x: 500, y: 0, width: 3000, height: 2250 });
  });

  it('세로 사진은 위아래를 잘라 고른 위치(위·가운데·아래)의 4:3을 남긴다', () => {
    // 준비
    const portrait = { width: 3000, height: 4000 };

    // 실행·확인
    expect(cropRectOf(portrait, 'start')).toEqual({ x: 0, y: 0, width: 3000, height: 2250 });
    expect(cropRectOf(portrait, 'center')).toEqual({ x: 0, y: 875, width: 3000, height: 2250 });
    expect(cropRectOf(portrait, 'end')).toEqual({ x: 0, y: 1750, width: 3000, height: 2250 });
  });

  it('정사각 사진은 위아래를 잘라 4:3을 남긴다', () => {
    expect(cropRectOf({ width: 2000, height: 2000 }, 'center')).toEqual({
      x: 0,
      y: 250,
      width: 2000,
      height: 1500,
    });
  });

  it('이미 4:3이면 자르지 않는다', () => {
    expect(cropRectOf({ width: 4032, height: 3024 }, 'end')).toEqual({
      x: 0,
      y: 0,
      width: 4032,
      height: 3024,
    });
  });

  it('어느 쪽을 자르는지 알려 준다 (버튼 이름: 위로·아래로 또는 왼쪽·오른쪽)', () => {
    expect(cropAxisOf({ width: 3000, height: 4000 })).toBe('vertical');
    expect(cropAxisOf({ width: 4000, height: 2250 })).toBe('horizontal');
    expect(cropAxisOf({ width: 1600, height: 1200 })).toBe('none');
  });

  it('잘라 낸 4:3의 짧은 쪽이 960px보다 작으면 너무 작다', () => {
    expect(isTooSmall({ width: 1280, height: 960 })).toBe(false);
    expect(isTooSmall({ width: 1279, height: 959 })).toBe(true);
    // 세로 사진은 가로가 짧은 쪽: 가로 1000이면 잘라 낸 4:3은 1000×750
    expect(isTooSmall({ width: 1000, height: 3000 })).toBe(true);
  });
});
