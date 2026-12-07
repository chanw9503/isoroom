import { describe, expect, it } from 'vitest';

import type { RoomScene } from '@shared/schemas/room-scene';

import { GRAND_BENCH_OFFSET, UPRIGHT_BENCH_OFFSET } from './furniture';
import { choosePlayer, shouldAnimate } from './player-pose';

const scene = (items: RoomScene['items']): RoomScene => ({ floor: 'oak', walls: [], items });

describe('연주하는 사람 자세 고르기', () => {
  it('의자 있는 업라이트 피아노가 있으면 피아노 의자에 앉아 치는 자세다', () => {
    // 실행
    const player = choosePlayer(scene([{ kind: 'upright', x: 1.45, z: 0.36, rot: 0 }]));

    // 확인
    expect(player).toMatchObject({ pose: 'pianist', x: 1.45, y: 0 });
    expect(player?.z).toBeCloseTo(0.36 + UPRIGHT_BENCH_OFFSET);
  });

  it('그랜드 피아노가 있으면 그랜드 의자에서 치고, 무대 위면 무대 높이에 앉는다 (아트홀)', () => {
    // 실행
    const player = choosePlayer(
      scene([
        { kind: 'stage', x: 5, z: 1.9, w: 9, d: 3.4 },
        { kind: 'grand', x: 4.6, z: 1.4, rot: 0, y: 0.35 },
        { kind: 'seats', x: 5, z: 5.6, cols: 10, rows: 4 },
      ]),
    );

    // 확인
    expect(player).toMatchObject({ pose: 'pianist', x: 4.6, y: 0.35 });
    expect(player?.z).toBeCloseTo(1.4 + GRAND_BENCH_OFFSET);
  });

  it('피아노 의자가 없고 보면대 반원이 있으면 반원 가운데에서 서서 연주한다 (관현악실)', () => {
    // 실행
    const player = choosePlayer(
      scene([
        { kind: 'upright', x: 0.36, z: 1.4, rot: 90, bench: false },
        { kind: 'ring', x: 3, z: 1.15, count: 6, radius: 1.35 },
      ]),
    );

    // 확인
    expect(player?.pose).toBe('violinist');
    expect(player?.x).toBeCloseTo(3);
  });

  it('악기도 보면대도 없는 방에는 사람을 두지 않는다', () => {
    // 실행 · 확인
    expect(choosePlayer(scene([{ kind: 'plant', x: 1, z: 1 }]))).toBeNull();
  });
});

describe('연주하는 사람 움직임', () => {
  const base = {
    elapsedMs: 0,
    tier: 'mid' as const,
    reducedMotion: false,
    hidden: false,
    contextLost: false,
  };

  it('처음 10초 동안은 움직인다', () => {
    // 실행 · 확인
    expect(shouldAnimate({ ...base, elapsedMs: 9_900 })).toBe(true);
  });

  it('10초가 지나면 멈춘다', () => {
    // 실행 · 확인
    expect(shouldAnimate({ ...base, elapsedMs: 10_000 })).toBe(false);
  });

  it('고사양 기기는 10초가 지나도 계속 움직인다', () => {
    // 실행 · 확인
    expect(shouldAnimate({ ...base, tier: 'high', elapsedMs: 60_000 })).toBe(true);
  });

  it('동작 줄이기 설정이면 처음부터 움직이지 않는다', () => {
    // 실행 · 확인
    expect(shouldAnimate({ ...base, tier: 'high', reducedMotion: true })).toBe(false);
  });

  it('화면이 숨겨졌거나 3D가 깨졌으면 움직이지 않는다', () => {
    // 실행 · 확인
    expect(shouldAnimate({ ...base, hidden: true })).toBe(false);
    expect(shouldAnimate({ ...base, contextLost: true })).toBe(false);
  });
});
