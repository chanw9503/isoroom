import { describe, expect, it } from 'vitest';

import { photoVariantOf } from './room-photos';

describe('사진 크기별 이름', () => {
  it('끝의 -1280을 다른 크기로 바꾼다 (WebP·JPEG)', () => {
    expect(photoVariantOf('/media/rooms/r/a-1280.webp', 640)).toBe('/media/rooms/r/a-640.webp');
    expect(photoVariantOf('rooms/r/a-1280.jpg', 1920)).toBe('rooms/r/a-1920.jpg');
  });

  it('앞부분에 -1280.이 있어도 끝만 바꾼다', () => {
    expect(photoVariantOf('rooms/x-1280.y/a-1280.webp', 640)).toBe('rooms/x-1280.y/a-640.webp');
  });
});
