import type { DeviceTier } from './device-tier';

/** 기기 등급별 3D 예산 (docs/architecture/3d.md). 방 만들기 테스트와 성능 측정이 이 값과 비교한다. */
export const BUDGETS: Record<
  DeviceTier,
  { drawCalls: number; triangles: number; textureSize: number; gpuMemoryMb: number }
> = {
  low: { drawCalls: 30, triangles: 60_000, textureSize: 1024, gpuMemoryMb: 16 },
  mid: { drawCalls: 30, triangles: 60_000, textureSize: 2048, gpuMemoryMb: 32 },
  high: { drawCalls: 50, triangles: 120_000, textureSize: 2048, gpuMemoryMb: 64 },
};
