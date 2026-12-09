import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { RoomDetail } from '@shared/schemas/room';

import { resetSceneStore, useSceneStore } from '@client/stores/scene-store';

import type { RoomPhoto } from '@client/shared/lib/room-photos';
import { RoomVisual } from './room-visual';

const ROOM: RoomDetail = {
  id: 'p1',
  name: '피아노 1',
  kind: 'practice',
  bookingMode: 'instant',
  capacity: 2,
  hourlyRate: 8000,
  equipment: ['업라이트 피아노'],
  layout3d: { x: 10, z: 4, width: 3, depth: 3 },
  coverPhoto: null,
  gltfUrl: null,
  scene3d: {
    floor: 'oak',
    walls: [],
    items: [{ kind: 'upright', x: 1.45, z: 0.36 }],
  },
  photos: [],
};

const PHOTOS: RoomPhoto[] = [
  { src: '/images/rooms/piano-1/sample-1-1280.webp', alt: '피아노 1 전체 모습', isSample: true },
  { src: '/images/rooms/piano-1/sample-2-1280.webp', alt: '피아노 1 악기 가까이', isSample: true },
  { src: '/images/rooms/piano-1/sample-3-1280.webp', alt: '피아노 1 정면', isSample: true },
];

/** WebGL2가 되는 기기처럼 꾸민다 (jsdom에는 없다) */
function pretendWebgl2() {
  vi.stubGlobal('WebGL2RenderingContext', class {});
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({
    getExtension: () => null,
    getParameter: () => null,
  } as unknown as RenderingContext);
}

beforeEach(() => resetSceneStore());
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('방 보기 그림 자리', () => {
  it('배치가 있는 방은 3D 자리를 열고 설명 문장을 단다', () => {
    // 준비
    pretendWebgl2();

    // 실행
    render(<RoomVisual room={ROOM} />);

    // 확인
    expect(useSceneStore.getState().room?.roomId).toBe('p1');
    expect(screen.getByText('피아노 1 3D 모형. 업라이트 피아노 1대가 있어요.')).toBeInTheDocument();
  });

  it('배치가 없는 방은 3D를 부르지 않고 사진 자리를 그대로 보여 준다', () => {
    // 준비
    pretendWebgl2();

    // 실행
    render(<RoomVisual room={{ ...ROOM, scene3d: null }} />);

    // 확인
    expect(screen.getByText('방 사진 준비 중')).toBeInTheDocument();
    expect(useSceneStore.getState().wasRequested).toBe(false);
    expect(screen.queryByText(/3D 모형/)).not.toBeInTheDocument();
  });

  describe('사진이 있는 방', () => {
    it('사진을 먼저 보여 주고 3D 자리를 열지 않는다', () => {
      // 준비
      pretendWebgl2();

      // 실행
      render(<RoomVisual room={ROOM} photos={PHOTOS} />);

      // 확인
      expect(screen.getByRole('img', { name: '피아노 1 전체 모습' })).toBeInTheDocument();
      expect(useSceneStore.getState().wasRequested).toBe(false);
    });

    it('첫 장만 바로 받고 나머지는 늦게 받는다', () => {
      // 실행
      render(<RoomVisual room={ROOM} photos={PHOTOS} />);

      // 확인
      expect(screen.getByRole('img', { name: '피아노 1 전체 모습' })).toHaveAttribute(
        'loading',
        'eager',
      );
      expect(screen.getByRole('img', { name: '피아노 1 악기 가까이' })).toHaveAttribute(
        'loading',
        'lazy',
      );
      expect(screen.getByRole('img', { name: '피아노 1 정면' })).toHaveAttribute('loading', 'lazy');
    });

    it('임시 그림이면 "예시 이미지"라고 적는다', () => {
      // 실행
      render(<RoomVisual room={ROOM} photos={PHOTOS} />);

      // 확인
      expect(screen.getByText(/예시 이미지/)).toBeInTheDocument();
    });

    it('실사진이면 "예시 이미지"라고 적지 않는다', () => {
      // 실행
      render(
        <RoomVisual room={ROOM} photos={PHOTOS.map((photo) => ({ ...photo, isSample: false }))} />,
      );

      // 확인
      expect(screen.queryByText(/예시 이미지/)).not.toBeInTheDocument();
    });

    it('"3D 배치"를 누르면 3D 자리를 열고, "사진"을 누르면 사진으로 돌아온다', async () => {
      // 준비
      pretendWebgl2();
      const user = userEvent.setup();
      render(<RoomVisual room={ROOM} photos={PHOTOS} />);

      // 실행
      await user.click(screen.getByRole('button', { name: '3D 배치' }));

      // 확인
      expect(useSceneStore.getState().room?.roomId).toBe('p1');
      expect(screen.queryByRole('img', { name: '피아노 1 전체 모습' })).not.toBeInTheDocument();

      // 실행
      await user.click(screen.getByRole('button', { name: '사진' }));

      // 확인
      expect(screen.getByRole('img', { name: '피아노 1 전체 모습' })).toBeInTheDocument();
    });

    it('사진과 3D를 바꿔도 포커스가 바꾸기 버튼에 남는다', async () => {
      // 준비
      pretendWebgl2();
      const user = userEvent.setup();
      render(<RoomVisual room={ROOM} photos={PHOTOS} />);

      // 실행
      await user.click(screen.getByRole('button', { name: '3D 배치' }));

      // 확인
      expect(screen.getByRole('button', { name: '사진' })).toHaveFocus();
    });

    it('3D를 불러오는 동안에는 "방 사진 준비 중" 대신 첫 사진을 보여 준다', async () => {
      // 준비
      pretendWebgl2();
      const user = userEvent.setup();
      render(<RoomVisual room={ROOM} photos={PHOTOS} />);

      // 실행
      await user.click(screen.getByRole('button', { name: '3D 배치' }));

      // 확인
      expect(screen.queryByText('방 사진 준비 중')).not.toBeInTheDocument();
    });

    it('장수가 바뀌면 화면 읽기 프로그램에 알린다', () => {
      // 실행
      render(<RoomVisual room={ROOM} photos={PHOTOS} />);

      // 확인
      expect(screen.getByText(/1 \/ 3/)).toHaveAttribute('aria-live', 'polite');
    });

    it('3D 배치가 없는 방은 "3D 배치" 버튼이 없다', () => {
      // 실행
      render(<RoomVisual room={{ ...ROOM, scene3d: null }} photos={PHOTOS} />);

      // 확인
      expect(screen.queryByRole('button', { name: '3D 배치' })).not.toBeInTheDocument();
    });

    it('고른 시간 안내는 사진 위에도 보인다', () => {
      // 실행
      render(<RoomVisual room={ROOM} photos={PHOTOS} overlay={<p>예약됨 · 19:00~21:00</p>} />);

      // 확인
      expect(screen.getByText('예약됨 · 19:00~21:00')).toBeInTheDocument();
    });
  });
});
