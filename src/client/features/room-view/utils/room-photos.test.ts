import { describe, expect, it } from 'vitest';

import { photoSrcSet, roomPhotos, type RoomPhotoCatalog } from './room-photos';

const CATALOG: RoomPhotoCatalog = {
  'studio_piano-1': [
    { src: '/images/rooms/piano-1/temp-1-1280.webp', alt: '피아노 1 전체', isSample: true },
    { src: '/images/rooms/piano-1/temp-2-1280.webp', alt: '피아노 1 악기', isSample: true },
  ],
};

describe('방 사진 목록', () => {
  it('사진이 있는 방은 등록한 순서대로 사진을 돌려준다', () => {
    // 실행
    const photos = roomPhotos('studio_piano-1', CATALOG);

    // 확인
    expect(photos.map((photo) => photo.alt)).toEqual(['피아노 1 전체', '피아노 1 악기']);
  });

  it('사진이 없는 방은 빈 목록을 돌려준다', () => {
    // 실행
    const photos = roomPhotos('studio_hall', CATALOG);

    // 확인
    expect(photos).toEqual([]);
  });

  it('srcset은 640·1280·1920 세 벌을 가로 크기와 함께 적는다', () => {
    // 실행
    const srcSet = photoSrcSet('/images/rooms/piano-1/temp-1-1280.webp');

    // 확인
    const [small, medium, large] = [
      '/images/rooms/piano-1/temp-1-640.webp',
      '/images/rooms/piano-1/temp-1-1280.webp',
      '/images/rooms/piano-1/temp-1-1920.webp',
    ];
    expect(srcSet).toBe(`${small} 640w, ${medium} 1280w, ${large} 1920w`);
  });
});
