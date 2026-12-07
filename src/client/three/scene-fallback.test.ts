import { describe, expect, it } from 'vitest';

import { INITIAL_SCENE_STATUS, sceneStatusReducer, type SceneEvent } from './scene-fallback';

const SUPPORTED = { webgl2: true, saveData: false };

function run(...events: SceneEvent[]) {
  return events.reduce(sceneStatusReducer, INITIAL_SCENE_STATUS);
}

describe('3D 상태', () => {
  describe('시작할 때', () => {
    it('WebGL2가 없으면 3D를 시작하지 않고 사진 자리를 둔다', () => {
      // 준비 · 실행
      const status = run({ type: 'start', support: { webgl2: false, saveData: false } });

      // 확인
      expect(status).toMatchObject({ phase: 'fallback', reason: 'unsupported' });
    });

    it('데이터 절약 모드면 손님이 누를 때까지 기다린다', () => {
      // 준비 · 실행
      const status = run({ type: 'start', support: { webgl2: true, saveData: true } });

      // 확인
      expect(status.phase).toBe('manual');
    });

    it('손님이 "3D로 보기"를 누르면 불러오기 시작한다', () => {
      // 준비 · 실행
      const status = run(
        { type: 'start', support: { webgl2: true, saveData: true } },
        { type: 'confirm' },
      );

      // 확인
      expect(status.phase).toBe('loading');
    });

    it('3D를 쓸 수 있으면 불러오기 시작하고, 준비되면 3D가 된다', () => {
      // 준비 · 실행
      const status = run({ type: 'start', support: SUPPORTED }, { type: 'ready' });

      // 확인
      expect(status.phase).toBe('ready');
    });
  });

  describe('10초 제한', () => {
    it('10초 안에 준비되지 않으면 2D로 남는다', () => {
      // 준비 · 실행
      const status = run({ type: 'start', support: SUPPORTED }, { type: 'loadTimeout' });

      // 확인
      expect(status).toMatchObject({ phase: 'fallback', reason: 'timeout' });
    });

    it('늦게 준비돼도 2D에서 바꾸지 않는다', () => {
      // 준비 · 실행
      const status = run(
        { type: 'start', support: SUPPORTED },
        { type: 'loadTimeout' },
        { type: 'ready' },
      );

      // 확인
      expect(status).toMatchObject({ phase: 'fallback', reason: 'timeout' });
    });

    it('이미 준비됐으면 시간 제한은 아무것도 바꾸지 않는다', () => {
      // 준비 · 실행
      const status = run(
        { type: 'start', support: SUPPORTED },
        { type: 'ready' },
        { type: 'loadTimeout' },
      );

      // 확인
      expect(status.phase).toBe('ready');
    });
  });

  describe('화면이 깨지면', () => {
    const ready = [{ type: 'start', support: SUPPORTED }, { type: 'ready' }] as SceneEvent[];

    it('2D로 바뀐다', () => {
      // 준비 · 실행
      const status = run(...ready, { type: 'contextLost' });

      // 확인
      expect(status.phase).toBe('lost');
    });

    it('3초 안에 복구되면 다시 3D가 된다', () => {
      // 준비 · 실행
      const status = run(...ready, { type: 'contextLost' }, { type: 'contextRestored' });

      // 확인
      expect(status.phase).toBe('ready');
    });

    it('3초 안에 복구되지 않으면 그 방문 동안 2D로 남는다', () => {
      // 준비 · 실행
      const status = run(
        ...ready,
        { type: 'contextLost' },
        { type: 'lostTimeout' },
        { type: 'contextRestored' },
      );

      // 확인
      expect(status).toMatchObject({ phase: 'fallback', reason: 'lost' });
    });

    it('두 번째로 깨지면 그 방문 동안 2D로 남는다', () => {
      // 준비 · 실행
      const status = run(
        ...ready,
        { type: 'contextLost' },
        { type: 'contextRestored' },
        { type: 'contextLost' },
        { type: 'contextRestored' },
      );

      // 확인
      expect(status).toMatchObject({ phase: 'fallback', reason: 'lost-twice', losses: 2 });
    });
  });

  it('3D 코드에서 에러가 나면 그 방문 동안 2D로 남는다', () => {
    // 준비 · 실행
    const status = run({ type: 'start', support: SUPPORTED }, { type: 'error' });

    // 확인
    expect(status).toMatchObject({ phase: 'fallback', reason: 'error' });
  });

  it('다른 방으로 옮겨 다시 시작해도 2D로 정해진 방문은 그대로다', () => {
    // 준비 · 실행
    const status = run(
      { type: 'start', support: SUPPORTED },
      { type: 'error' },
      { type: 'start', support: SUPPORTED },
    );

    // 확인
    expect(status).toMatchObject({ phase: 'fallback', reason: 'error' });
  });
});
