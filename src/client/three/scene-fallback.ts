/**
 * 3D 상태 기계: 기다림 → 불러오는 중 → 3D → (깨짐) → 2D.
 * 2D(fallback)가 되면 그 방문 동안 그대로다. 3D가 실패해도 예약은 2D로 끝까지 된다 (절대 규칙 8).
 */
import type { DeviceSupport } from './device-tier';

/** 3D가 이 시간 안에 준비되지 않으면 2D로 남는다 */
export const LOAD_TIMEOUT_MS = 10_000;
/** 깨진 화면이 이 시간 안에 복구되지 않으면 2D로 남는다 */
export const LOST_RECOVER_MS = 3_000;

export type FallbackReason = 'unsupported' | 'timeout' | 'lost' | 'lost-twice' | 'error';

export type ScenePhase = 'idle' | 'manual' | 'loading' | 'ready' | 'lost' | 'fallback';

export type SceneStatus = {
  phase: ScenePhase;
  reason: FallbackReason | null;
  /** 이번 방문에 화면이 깨진 횟수 */
  losses: number;
};

export type SceneEvent =
  | { type: 'start'; support: DeviceSupport }
  | { type: 'confirm' }
  | { type: 'ready' }
  | { type: 'loadTimeout' }
  | { type: 'contextLost' }
  | { type: 'contextRestored' }
  | { type: 'lostTimeout' }
  | { type: 'error' };

export const INITIAL_SCENE_STATUS: SceneStatus = { phase: 'idle', reason: null, losses: 0 };

const MAX_LOSSES = 2;

function toFallback(status: SceneStatus, reason: FallbackReason): SceneStatus {
  return { ...status, phase: 'fallback', reason };
}

export function sceneStatusReducer(status: SceneStatus, event: SceneEvent): SceneStatus {
  if (status.phase === 'fallback') return status;

  switch (event.type) {
    case 'start':
      if (status.phase !== 'idle') return status;
      if (!event.support.webgl2) return toFallback(status, 'unsupported');
      return { ...status, phase: event.support.saveData ? 'manual' : 'loading' };
    case 'confirm':
      return status.phase === 'manual' ? { ...status, phase: 'loading' } : status;
    case 'ready':
      return status.phase === 'loading' ? { ...status, phase: 'ready' } : status;
    case 'loadTimeout':
      return status.phase === 'loading' ? toFallback(status, 'timeout') : status;
    case 'contextLost': {
      if (status.phase !== 'ready') return status;
      const losses = status.losses + 1;
      if (losses >= MAX_LOSSES) return toFallback({ ...status, losses }, 'lost-twice');
      return { ...status, phase: 'lost', losses };
    }
    case 'contextRestored':
      return status.phase === 'lost' ? { ...status, phase: 'ready' } : status;
    case 'lostTimeout':
      return status.phase === 'lost' ? toFallback(status, 'lost') : status;
    case 'error':
      return toFallback(status, 'error');
  }
}
