import { expandItems, GRAND_BENCH_OFFSET, UPRIGHT_BENCH_OFFSET } from '@shared/room-scene-layout';
import type { RoomScene } from '@shared/schemas/room-scene';

import type { DeviceTier } from './device-tier';

/** 반원 가운데에서 앞쪽(의자 쪽)으로 선 자리 (반지름에 곱함, M3 시안 값) */
const RING_STAND_FORWARD = 0.63;
/** 사람은 처음 이 시간만 움직이고 멈춘다 (고사양은 계속) */
export const PLAYER_MOTION_MS = 10_000;
/** 사람 움직임은 1초에 이만큼만 그린다 */
export const PLAYER_FPS = 15;

export type PlayerPose = 'pianist' | 'violinist';

/** 연주하는 사람의 자세와 자리. rotation은 라디안이고, 0이면 사람이 뒤쪽(-z)을 본다 */
export type PlayerPlacement = {
  pose: PlayerPose;
  x: number;
  y: number;
  z: number;
  rotation: number;
};

/** 물건 자리에서 그 물건의 앞뒤 방향으로 distance만큼 옮긴 자리 */
function offset(x: number, z: number, rotation: number, distance: number) {
  return { x: x + Math.sin(rotation) * distance, z: z + Math.cos(rotation) * distance };
}

/**
 * 방의 악기에 맞는 사람 자세를 고른다.
 * 그랜드 → 그랜드 의자에서 치기(무대 위면 무대 높이), 의자 있는 업라이트 → 피아노 치기,
 * 보면대 반원 → 반원 가운데에서 서서 연주. 어느 것도 없으면 사람을 두지 않는다.
 */
export function choosePlayer(scene: RoomScene): PlayerPlacement | null {
  const items = scene.items;
  const placed = expandItems(items);

  const grand = placed.find((item) => item.kind === 'grand');
  if (grand) {
    return {
      pose: 'pianist',
      ...offset(grand.x, grand.z, grand.rotation, GRAND_BENCH_OFFSET),
      y: grand.y ?? 0,
      // 그랜드 의자는 건반 쪽이라 사람이 피아노를 보려면 반대로 돈다
      rotation: grand.rotation + Math.PI,
    };
  }
  const upright = placed.find((item) => item.kind === 'upright' && item.bench !== false);
  if (upright) {
    return {
      pose: 'pianist',
      ...offset(upright.x, upright.z, upright.rotation, UPRIGHT_BENCH_OFFSET),
      y: 0,
      rotation: upright.rotation,
    };
  }
  const ring = items.find((item) => item.kind === 'ring');
  if (ring) {
    return {
      pose: 'violinist',
      x: ring.x,
      y: 0,
      z: ring.z + ring.radius * RING_STAND_FORWARD,
      rotation: Math.PI,
    };
  }
  return null;
}

export type MotionInput = {
  elapsedMs: number;
  tier: DeviceTier;
  reducedMotion: boolean;
  hidden: boolean;
  contextLost: boolean;
};

/** 사람이 지금 움직여도 되는지: 동작 줄이기·숨긴 화면·깨진 3D면 멈춤, 10초 뒤에는 고사양만 */
export function shouldAnimate(input: MotionInput): boolean {
  if (input.reducedMotion || input.hidden || input.contextLost) return false;
  return input.tier === 'high' || input.elapsedMs < PLAYER_MOTION_MS;
}

/** 자세 세 개 사이를 오가는 비율 (자세 1·2의 모프 가중치). 2.4초에 한 번 돈다 */
export function poseWeights(elapsedMs: number): [number, number] {
  const phase = Math.sin((elapsedMs / 2_400) * 2 * Math.PI);
  return [Math.max(0, phase), Math.max(0, -phase)];
}
