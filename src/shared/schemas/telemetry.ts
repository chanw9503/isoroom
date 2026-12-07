import { z } from 'zod';

/**
 * 3D 성능 기록 (ADR 30). 이 칸들만 받고 로그에 남긴다. 개인정보·주소·기기 문자열은 넣지 않는다.
 * 정한 칸 밖의 값은 Zod가 버린다 (z.object 기본 동작).
 */
export const sceneTelemetrySchema = z.object({
  tier: z.enum(['low', 'mid', 'high', 'none']),
  outcome: z.enum(['3d', '2d']),
  reason: z.enum(['unsupported', 'timeout', 'lost', 'lost-twice', 'error']).optional(),
  p90Ms: z.number().int().min(0).max(1000).optional(),
  losses: z.number().int().min(0).max(10),
  viewport: z.enum(['phone', 'tablet', 'desktop']),
});

export type SceneTelemetry = z.infer<typeof sceneTelemetrySchema>;
