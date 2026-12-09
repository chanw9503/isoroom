import { describe, expect, it } from 'vitest';

import { displayPhotos, photoSrcSet, roomPhotos, type RoomPhotoCatalog } from './room-photos';

const CATALOG: RoomPhotoCatalog = {
  'studio_piano-1': [
    { src: '/images/rooms/piano-1/sample-1-1280.webp', alt: '피아노 1 전체', isSample: true },
    { src: '/images/rooms/piano-1/sample-2-1280.webp', alt: '피아노 1 악기', isSample: true },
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
    const srcSet = photoSrcSet('/images/rooms/piano-1/sample-1-1280.webp');

    // 확인
    const [small, medium, large] = [
      '/images/rooms/piano-1/sample-1-640.webp',
      '/images/rooms/piano-1/sample-1-1280.webp',
      '/images/rooms/piano-1/sample-1-1920.webp',
    ];
    expect(srcSet).toBe(`${small} 640w, ${medium} 1280w, ${large} 1920w`);
  });

  it('.jpg 사진도 srcset 세 벌을 만든다', () => {
    // 실행
    const srcSet = photoSrcSet('/media/rooms/p1/a-1280.jpg');

    // 확인
    const [small, medium, large] = [
      '/media/rooms/p1/a-640.jpg',
      '/media/rooms/p1/a-1280.jpg',
      '/media/rooms/p1/a-1920.jpg',
    ];
    expect(srcSet).toBe(`${small} 640w, ${medium} 1280w, ${large} 1920w`);
  });

  it('사장님이 올린 사진이 있으면 그것을 쓰고 임시 그림은 쓰지 않는다', () => {
    // 준비
    const uploaded = [{ src: '/media/rooms/p1/a-1280.webp', alt: '방 전체', isSample: false }];

    // 실행
    const photos = displayPhotos({ id: 'studio_piano-1', photos: uploaded }, CATALOG);

    // 확인
    expect(photos).toEqual(uploaded);
  });

  it('사장님이 올린 사진이 없으면 임시 그림을 쓴다', () => {
    // 실행
    const photos = displayPhotos({ id: 'studio_piano-1', photos: [] }, CATALOG);

    // 확인
    expect(photos.map((photo) => photo.alt)).toEqual(['피아노 1 전체', '피아노 1 악기']);
  });
});
