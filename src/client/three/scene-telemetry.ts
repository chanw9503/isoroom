import type { SceneTelemetry } from '@shared/schemas/telemetry';

import type { DeviceTier } from './device-tier';
import type { SceneStatus } from './scene-fallback';

/**
 * 3D 성능 기록 (ADR 30): 방문당 한 번, 정한 칸만 서버로 보낸다.
 * 이 파일은 three를 가져오지 않는다 (2D로 끝나는 방문도 보내야 해서 3D 자리에서 쓴다).
 */

/** 화면 폭은 구간으로만 */
export function viewportBucket(width: number): SceneTelemetry['viewport'] {
  if (width < 640) return 'phone';
  if (width < 1024) return 'tablet';
  return 'desktop';
}

export type TelemetryInput = {
  status: SceneStatus;
  tier: DeviceTier | null;
  p90Ms: number | null;
  viewportWidth: number;
};

/** 3D가 떴거나(ready) 2D로 끝났을(fallback) 때의 기록. 그 밖의 상태면 null */
export function telemetryPayload({
  status,
  tier,
  p90Ms,
  viewportWidth,
}: TelemetryInput): SceneTelemetry | null {
  const base = {
    tier: tier ?? 'none',
    losses: Math.min(10, status.losses),
    viewport: viewportBucket(viewportWidth),
  } as const;
  if (status.phase === 'fallback') {
    return { ...base, outcome: '2d', reason: status.reason ?? 'error' };
  }
  if (status.phase === 'ready') {
    return {
      ...base,
      outcome: '3d',
      ...(p90Ms === null ? {} : { p90Ms: Math.min(1000, Math.round(p90Ms)) }),
    };
  }
  return null;
}

/** 처음 한 번만 보내는 함수를 만든다 */
export function createTelemetryReporter(send: (payload: SceneTelemetry) => void) {
  let isSent = false;
  return (payload: SceneTelemetry) => {
    if (isSent) return;
    isSent = true;
    send(payload);
  };
}

/**
 * 보내고 잊는다. 실패해도 손님 화면에는 아무 일도 없다.
 * keepalive로 보내 페이지를 떠나는 중에도 전달된다 (hc 클라이언트는 keepalive를 못 넘겨 fetch를 쓴다).
 */
function sendTelemetry(payload: SceneTelemetry) {
  void fetch('/api/telemetry/3d', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
    keepalive: true,
  }).catch(() => undefined);
}

/** 이번 방문의 기록 보내기 (앱에 하나) */
export const reportSceneTelemetry = createTelemetryReporter(sendTelemetry);
