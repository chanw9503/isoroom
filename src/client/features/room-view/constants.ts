import type { RoomPhotoCatalog } from './utils/room-photos';

/**
 * 방별 사진 (첫 장이 대표). 지금은 실사진이 오기 전 임시 그림이다: 방의 3D 배치를 사람 눈높이에서 그렸다.
 * 사장님 사진 올리기(계획 PR 2)가 붙으면 방 보기 API의 사진으로 바뀐다.
 * 주소는 가로 1280 파일 하나만 적는다 (640·1920은 같은 이름 규칙, scripts/public-images.test.ts가 검사).
 */
export const ROOM_PHOTOS: RoomPhotoCatalog = {
  'lien-musicstudio_hall': [
    {
      src: '/images/rooms/hall/temp-1-1280.webp',
      alt: '아트홀 예시 그림: 객석과 무대',
      isSample: true,
    },
    {
      src: '/images/rooms/hall/temp-2-1280.webp',
      alt: '아트홀 예시 그림: 무대 위 그랜드 피아노',
      isSample: true,
    },
    {
      src: '/images/rooms/hall/temp-3-1280.webp',
      alt: '아트홀 예시 그림: 객석 뒤에서 본 무대',
      isSample: true,
    },
  ],
  'lien-musicstudio_orchestra-a': [
    {
      src: '/images/rooms/orchestra-a/temp-1-1280.webp',
      alt: '관현악 A 예시 그림: 방 전체',
      isSample: true,
    },
    {
      src: '/images/rooms/orchestra-a/temp-2-1280.webp',
      alt: '관현악 A 예시 그림: 업라이트 피아노',
      isSample: true,
    },
    {
      src: '/images/rooms/orchestra-a/temp-3-1280.webp',
      alt: '관현악 A 예시 그림: 보면대와 의자',
      isSample: true,
    },
  ],
  'lien-musicstudio_orchestra-b': [
    {
      src: '/images/rooms/orchestra-b/temp-1-1280.webp',
      alt: '관현악 B 예시 그림: 방 전체',
      isSample: true,
    },
    {
      src: '/images/rooms/orchestra-b/temp-2-1280.webp',
      alt: '관현악 B 예시 그림: 업라이트 피아노',
      isSample: true,
    },
    {
      src: '/images/rooms/orchestra-b/temp-3-1280.webp',
      alt: '관현악 B 예시 그림: 보면대와 의자',
      isSample: true,
    },
  ],
  'lien-musicstudio_piano-1': [
    {
      src: '/images/rooms/piano-1/temp-1-1280.webp',
      alt: '피아노 1 예시 그림: 방 전체',
      isSample: true,
    },
    {
      src: '/images/rooms/piano-1/temp-2-1280.webp',
      alt: '피아노 1 예시 그림: 업라이트 피아노 가까이',
      isSample: true,
    },
    {
      src: '/images/rooms/piano-1/temp-3-1280.webp',
      alt: '피아노 1 예시 그림: 피아노 정면',
      isSample: true,
    },
  ],
  'lien-musicstudio_piano-2': [
    {
      src: '/images/rooms/piano-2/temp-1-1280.webp',
      alt: '피아노 2 예시 그림: 방 전체',
      isSample: true,
    },
    {
      src: '/images/rooms/piano-2/temp-2-1280.webp',
      alt: '피아노 2 예시 그림: 업라이트 피아노 가까이',
      isSample: true,
    },
    {
      src: '/images/rooms/piano-2/temp-3-1280.webp',
      alt: '피아노 2 예시 그림: 피아노 정면',
      isSample: true,
    },
  ],
  'lien-musicstudio_grand': [
    {
      src: '/images/rooms/grand/temp-1-1280.webp',
      alt: '그랜드룸 예시 그림: 방 전체',
      isSample: true,
    },
    {
      src: '/images/rooms/grand/temp-2-1280.webp',
      alt: '그랜드룸 예시 그림: 그랜드 피아노 가까이',
      isSample: true,
    },
    {
      src: '/images/rooms/grand/temp-3-1280.webp',
      alt: '그랜드룸 예시 그림: 피아노 정면',
      isSample: true,
    },
  ],
};
