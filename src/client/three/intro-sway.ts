import { ORBIT_LIMITS } from './camera-fit';

/**
 * 3D가 처음 뜰 때 방을 좌우로 한 번 살짝 흔든다. 사진이 아니라 돌릴 수 있는 3D라는 걸 알리려고.
 * 방문마다 한 번, 손님이 만지면 바로 멈춘다. 동작 줄이기 설정이면 하지 않는다 (scene-host.tsx).
 */
export const INTRO_SWAY_MS = 1_800;
/** 흔드는 폭 (라디안, 약 20도) */
const AMPLITUDE = 0.35;

/** 흔들기 시작 후 `elapsedMs`일 때 방위각. 끝났으면 null */
export function introSwayAzimuth(base: number, elapsedMs: number): number | null {
  if (elapsedMs >= INTRO_SWAY_MS) return null;
  const t = Math.max(0, elapsedMs) / INTRO_SWAY_MS;
  // 한 번 오른쪽 → 왼쪽으로 갔다가 처음 자리로. 시작과 끝은 부드럽게 (sin 봉투)
  const offset = AMPLITUDE * Math.sin(2 * Math.PI * t) * Math.sin(Math.PI * t);
  return Math.min(ORBIT_LIMITS.maxAzimuth, Math.max(ORBIT_LIMITS.minAzimuth, base + offset));
}
