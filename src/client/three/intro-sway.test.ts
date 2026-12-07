import { describe, expect, it } from 'vitest';

import { ORBIT_LIMITS } from './camera-fit';
import { INTRO_SWAY_MS, introSwayAzimuth } from './intro-sway';

describe('처음 뜰 때 한 번 흔들기', () => {
  it('처음 자리에서 시작한다', () => {
    // 실행·확인
    expect(introSwayAzimuth(ORBIT_LIMITS.azimuth, 0)).toBeCloseTo(ORBIT_LIMITS.azimuth);
  });

  it('도중에는 처음 자리에서 눈에 띄게 옆으로 돈다', () => {
    // 실행
    const offsets = [0.1, 0.2, 0.3, 0.4, 0.6, 0.8].map((t) =>
      Math.abs(introSwayAzimuth(ORBIT_LIMITS.azimuth, t * INTRO_SWAY_MS)! - ORBIT_LIMITS.azimuth),
    );

    // 확인: 10도 넘게 움직인 때가 있다
    expect(Math.max(...offsets)).toBeGreaterThan((10 * Math.PI) / 180);
  });

  it('도중에도 돌릴 수 있는 범위를 벗어나지 않는다', () => {
    // 실행·확인
    for (let ms = 0; ms < INTRO_SWAY_MS; ms += 40) {
      const azimuth = introSwayAzimuth(ORBIT_LIMITS.azimuth, ms)!;
      expect(azimuth).toBeGreaterThanOrEqual(ORBIT_LIMITS.minAzimuth);
      expect(azimuth).toBeLessThanOrEqual(ORBIT_LIMITS.maxAzimuth);
    }
  });

  it('시간이 다 되면 처음 자리로 돌아와 끝난다', () => {
    // 실행·확인
    expect(introSwayAzimuth(ORBIT_LIMITS.azimuth, INTRO_SWAY_MS - 1)).toBeCloseTo(
      ORBIT_LIMITS.azimuth,
      2,
    );
    expect(introSwayAzimuth(ORBIT_LIMITS.azimuth, INTRO_SWAY_MS)).toBeNull();
  });
});
