import { render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { RoomDetail } from '@shared/schemas/room';

import { resetSceneStore, useSceneStore } from '@client/stores/scene-store';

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
  gltfUrl: null,
  scene3d: {
    floor: 'oak',
    walls: [],
    items: [{ kind: 'upright', x: 1.45, z: 0.36 }],
  },
};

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
});
