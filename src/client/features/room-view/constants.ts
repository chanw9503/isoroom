import type { RoomPhotoCatalog } from './utils/room-photos';

/**
 * 방별 예시 사진 (첫 장이 대표). 사장님이 실사진을 올리기 전까지 쓰는 무료 사진(Unsplash 라이선스)이다.
 * 실제 그 방이 아니므로 화면에 "예시 이미지"로 표시한다 (isSample). 출처: public/images/rooms/CREDITS.md
 * 사장님이 사진 메뉴에서 한 장이라도 올리면 방 보기 API의 사진으로 바뀐다.
 * 주소는 가로 1280 파일 하나만 적는다 (640·1920은 같은 이름 규칙, scripts/public-images.test.ts가 검사).
 */
export const ROOM_PHOTOS: RoomPhotoCatalog = {
  'lien-musicstudio_hall': [
    {
      src: '/images/rooms/hall/sample-1-1280.webp',
      alt: '아트홀 예시 사진: 객석과 무대 위 그랜드 피아노',
      isSample: true,
    },
    {
      src: '/images/rooms/hall/sample-2-1280.webp',
      alt: '아트홀 예시 사진: 위에서 본 공연장',
      isSample: true,
    },
    {
      src: '/images/rooms/hall/sample-3-1280.webp',
      alt: '아트홀 예시 사진: 조명이 비친 무대',
      isSample: true,
    },
  ],
  'lien-musicstudio_orchestra-a': [
    {
      src: '/images/rooms/orchestra-a/sample-1-1280.webp',
      alt: '관현악 A 예시 사진: 보면대와 의자',
      isSample: true,
    },
    {
      src: '/images/rooms/orchestra-a/sample-2-1280.webp',
      alt: '관현악 A 예시 사진: 보면대 위 악보',
      isSample: true,
    },
    {
      src: '/images/rooms/orchestra-a/sample-3-1280.webp',
      alt: '관현악 A 예시 사진: 줄지어 놓인 보면대와 의자',
      isSample: true,
    },
  ],
  'lien-musicstudio_orchestra-b': [
    {
      src: '/images/rooms/orchestra-b/sample-2-1280.webp',
      alt: '관현악 B 예시 사진: 보면대와 기타가 있는 방',
      isSample: true,
    },
    {
      src: '/images/rooms/orchestra-b/sample-1-1280.webp',
      alt: '관현악 B 예시 사진: 보면대 위 악보',
      isSample: true,
    },
    {
      src: '/images/rooms/orchestra-b/sample-3-1280.webp',
      alt: '관현악 B 예시 사진: 그랜드 피아노와 의자',
      isSample: true,
    },
  ],
  'lien-musicstudio_piano-1': [
    {
      src: '/images/rooms/piano-1/sample-1-1280.webp',
      alt: '피아노 1 예시 사진: 업라이트 피아노와 의자',
      isSample: true,
    },
    {
      src: '/images/rooms/piano-1/sample-2-1280.webp',
      alt: '피아노 1 예시 사진: 악보를 올린 업라이트 피아노',
      isSample: true,
    },
    {
      src: '/images/rooms/piano-1/sample-3-1280.webp',
      alt: '피아노 1 예시 사진: 방 한쪽의 업라이트 피아노',
      isSample: true,
    },
  ],
  'lien-musicstudio_piano-2': [
    {
      src: '/images/rooms/piano-2/sample-1-1280.webp',
      alt: '피아노 2 예시 사진: 디지털 피아노와 의자',
      isSample: true,
    },
    {
      src: '/images/rooms/piano-2/sample-2-1280.webp',
      alt: '피아노 2 예시 사진: 창가의 키보드',
      isSample: true,
    },
    {
      src: '/images/rooms/piano-2/sample-3-1280.webp',
      alt: '피아노 2 예시 사진: 검은 업라이트 피아노',
      isSample: true,
    },
  ],
  'lien-musicstudio_grand': [
    {
      src: '/images/rooms/grand/sample-1-1280.webp',
      alt: '그랜드룸 예시 사진: 창가의 그랜드 피아노와 의자',
      isSample: true,
    },
    {
      src: '/images/rooms/grand/sample-2-1280.webp',
      alt: '그랜드룸 예시 사진: 햇빛이 드는 방의 그랜드 피아노',
      isSample: true,
    },
    {
      src: '/images/rooms/grand/sample-3-1280.webp',
      alt: '그랜드룸 예시 사진: 뚜껑을 연 그랜드 피아노',
      isSample: true,
    },
  ],
};
