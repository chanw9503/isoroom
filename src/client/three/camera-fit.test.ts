import { describe, expect, it } from 'vitest';

import { ORBIT_LIMITS, cameraFit, orbitPosition } from './camera-fit';

describe('카메라 맞추기', () => {
  it('큰 방일수록 카메라가 멀리 선다', () => {
    // 실행
    const small = cameraFit({ width: 3, depth: 3 }, 1.6);
    const hall = cameraFit({ width: 10, depth: 12 }, 1.6);

    // 확인
    expect(hall.distance).toBeGreaterThan(small.distance);
  });

  it('세로로 긴 화면(폰)에서는 방 전체가 보이게 조금 더 멀리 선다', () => {
    // 실행
    const phone = cameraFit({ width: 3, depth: 3 }, 0.8);
    const pc = cameraFit({ width: 3, depth: 3 }, 1.6);

    // 확인
    expect(phone.distance).toBeGreaterThan(pc.distance);
  });

  it('당겨 보기·밀어 보기 범위는 방 크기에 맞춘 거리 둘레다', () => {
    // 실행
    const fit = cameraFit({ width: 5, depth: 4 }, 1.6);

    // 확인
    expect(fit.minDistance).toBeLessThan(fit.distance);
    expect(fit.maxDistance).toBeGreaterThan(fit.distance);
  });

  it('돌릴 수 있는 끝까지 돌려도 바닥 아래나 뒤쪽·왼쪽 벽 뒤로 가지 않는다', () => {
    // 준비
    const size = { width: 5, depth: 4 };
    const fit = cameraFit(size, 1.6);
    const { minAzimuth, maxAzimuth, minPolar, maxPolar } = ORBIT_LIMITS;

    for (const azimuth of [minAzimuth, maxAzimuth]) {
      for (const polar of [minPolar, maxPolar]) {
        for (const distance of [fit.minDistance, fit.maxDistance]) {
          // 실행
          const [x, y, z] = orbitPosition(fit.target, distance, azimuth, polar);

          // 확인
          expect(y).toBeGreaterThan(0);
          expect(x).toBeGreaterThan(0);
          expect(z).toBeGreaterThan(0);
        }
      }
    }
  });
});
