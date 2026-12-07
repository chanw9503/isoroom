import { act, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { resetSceneStore, useSceneStore } from '../stores/scene-store';
import { SceneSlot } from './scene-slot';

const ROOM = {
  roomId: 'p1',
  name: '피아노 1',
  width: 3,
  depth: 3,
  scene: { floor: 'oak' as const, walls: [], items: [] },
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

describe('3D 자리', () => {
  it('데이터 절약 모드면 3D를 자동으로 띄우지 않고 "3D로 보기" 버튼을 보여 준다', async () => {
    // 준비
    pretendWebgl2();
    vi.stubGlobal('navigator', { ...navigator, connection: { saveData: true } });

    // 실행
    render(<SceneSlot room={ROOM} fallback={<p>방 사진 준비 중</p>} />);

    // 확인
    expect(await screen.findByRole('button', { name: '3D로 보기' })).toBeInTheDocument();
    expect(useSceneStore.getState().status.phase).toBe('manual');
  });

  it('"3D로 보기"를 누르면 불러오기 시작하고 버튼이 사라진다', async () => {
    // 준비
    pretendWebgl2();
    vi.stubGlobal('navigator', { ...navigator, connection: { saveData: true } });
    render(<SceneSlot room={ROOM} fallback={<p>방 사진 준비 중</p>} />);

    // 실행
    await userEvent.click(await screen.findByRole('button', { name: '3D로 보기' }));

    // 확인
    expect(useSceneStore.getState().status.phase).toBe('loading');
    expect(screen.queryByRole('button', { name: '3D로 보기' })).not.toBeInTheDocument();
  });

  it('3D를 쓸 수 있으면 기기 등급을 먼저 정하고 이 방을 장면으로 요청한다', () => {
    // 준비
    pretendWebgl2();

    // 실행
    render(<SceneSlot room={ROOM} fallback={<p>방 사진 준비 중</p>} />);

    // 확인
    const state = useSceneStore.getState();
    expect(state.status.phase).toBe('loading');
    expect(state.tier).not.toBeNull();
    expect(state.room).toEqual(ROOM);
  });

  it('불러오는 동안과 2D일 때는 사진 자리를 보여 준다', () => {
    // 준비 · 실행: jsdom은 WebGL2가 없다
    render(<SceneSlot room={ROOM} fallback={<p>방 사진 준비 중</p>} />);

    // 확인
    expect(screen.getByText('방 사진 준비 중')).toBeVisible();
    expect(useSceneStore.getState().status).toMatchObject({
      phase: 'fallback',
      reason: 'unsupported',
    });
  });

  it('10초 안에 준비되지 않으면 2D로 남는다', () => {
    // 준비
    vi.useFakeTimers();
    pretendWebgl2();
    render(<SceneSlot room={ROOM} fallback={<p>방 사진 준비 중</p>} />);

    // 실행
    vi.advanceTimersByTime(10_000);

    // 확인
    expect(useSceneStore.getState().status).toMatchObject({ phase: 'fallback', reason: 'timeout' });
    vi.useRealTimers();
  });

  it('자리를 떠나면 장면 요청과 자리를 거둔다', () => {
    // 준비
    pretendWebgl2();
    const { unmount } = render(<SceneSlot room={ROOM} fallback={<p>방 사진 준비 중</p>} />);

    // 실행
    unmount();

    // 확인
    expect(useSceneStore.getState()).toMatchObject({ slot: null, room: null });
  });

  describe('돌려 보는 법 안내 (폰)', () => {
    function showReady3d() {
      pretendWebgl2();
      vi.stubGlobal('matchMedia', (query: string) => ({ matches: query === '(pointer: coarse)' }));
      const view = render(<SceneSlot room={ROOM} fallback={<p>방 사진 준비 중</p>} />);
      act(() => useSceneStore.getState().dispatch({ type: 'ready' }));
      const figure = view.container.querySelector('figure')!;
      return { figure };
    }
    const touch = { pointerId: 1, pointerType: 'touch' };

    it('3D가 뜨면 옆으로 밀어 돌리라고 알려 준다', () => {
      // 준비 · 실행
      showReady3d();

      // 확인
      expect(screen.getByText('옆으로 밀어 돌려 보세요')).toBeInTheDocument();
    });

    it('한 손가락으로 옆으로 밀어 돌리면 안내가 사라진다', () => {
      // 준비
      const { figure } = showReady3d();

      // 실행
      fireEvent.pointerDown(figure, { ...touch, clientX: 50, clientY: 100 });
      fireEvent.pointerUp(figure, { ...touch, clientX: 200, clientY: 100 });

      // 확인
      expect(screen.queryByText('옆으로 밀어 돌려 보세요')).not.toBeInTheDocument();
    });

    it('위아래로 밀어 페이지를 스크롤하면(브라우저가 pointercancel을 보냄) 안내가 남는다', () => {
      // 준비
      const { figure } = showReady3d();

      // 실행
      fireEvent.pointerDown(figure, { ...touch, clientX: 100, clientY: 50 });
      fireEvent.pointerCancel(figure, { ...touch, clientX: 100, clientY: 200 });

      // 확인
      expect(screen.getByText('옆으로 밀어 돌려 보세요')).toBeInTheDocument();
    });

    it('안내가 사라진 뒤 톡 누르면 다시 보인다', () => {
      // 준비
      const { figure } = showReady3d();
      fireEvent.pointerDown(figure, { ...touch, clientX: 50, clientY: 100 });
      fireEvent.pointerUp(figure, { ...touch, clientX: 200, clientY: 100 });

      // 실행
      fireEvent.pointerDown(figure, { ...touch, clientX: 100, clientY: 100 });
      fireEvent.pointerUp(figure, { ...touch, clientX: 101, clientY: 100 });

      // 확인
      expect(screen.getByText('옆으로 밀어 돌려 보세요')).toBeInTheDocument();
    });
  });
});
