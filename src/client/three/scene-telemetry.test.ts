import { describe, expect, it, vi } from 'vitest';

import { createTelemetryReporter, telemetryPayload, viewportBucket } from './scene-telemetry';

describe('3D 성능 기록', () => {
  it('화면 폭을 폰·태블릿·PC 구간으로만 낸다', () => {
    // 실행 · 확인
    expect([viewportBucket(390), viewportBucket(800), viewportBucket(1440)]).toEqual([
      'phone',
      'tablet',
      'desktop',
    ]);
  });

  it('3D가 뜨면 등급과 90% 프레임 시간을 정수로 낸다', () => {
    // 실행
    const payload = telemetryPayload({
      status: { phase: 'ready', reason: null, losses: 1 },
      tier: 'high',
      p90Ms: 16.7,
      viewportWidth: 1440,
    });

    // 확인
    expect(payload).toEqual({
      tier: 'high',
      outcome: '3d',
      p90Ms: 17,
      losses: 1,
      viewport: 'desktop',
    });
  });

  it('2D로 바뀌면 이유를 내고, 기기 등급이 없으면 none이다', () => {
    // 실행
    const payload = telemetryPayload({
      status: { phase: 'fallback', reason: 'unsupported', losses: 0 },
      tier: null,
      p90Ms: null,
      viewportWidth: 390,
    });

    // 확인
    expect(payload).toEqual({
      tier: 'none',
      outcome: '2d',
      reason: 'unsupported',
      losses: 0,
      viewport: 'phone',
    });
  });

  it('방문당 한 번만 보낸다', () => {
    // 준비
    const send = vi.fn<(payload: unknown) => void>();
    const report = createTelemetryReporter(send);
    const payload = { tier: 'mid', outcome: '3d', losses: 0, viewport: 'phone' } as const;

    // 실행
    report(payload);
    report({ ...payload, outcome: '2d', reason: 'lost' });

    // 확인
    expect(send).toHaveBeenCalledTimes(1);
    expect(send).toHaveBeenCalledWith(payload);
  });
});
