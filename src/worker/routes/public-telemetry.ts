import { sceneTelemetrySchema } from '@shared/schemas/telemetry';
import { Hono } from 'hono';

import type { AppEnv } from '../env';
import { parseInput } from '../lib/parse-input';
import { logSceneTelemetry } from '../lib/logger';

/** 3D 성능 기록 (ADR 30). 정한 칸만 로그 한 줄로 남기고 저장하지 않는다 */
export const publicTelemetry = new Hono<AppEnv>().post('/telemetry/3d', async (c) => {
  const body: unknown = await c.req.json().catch(() => null);
  logSceneTelemetry(parseInput(sceneTelemetrySchema, body));
  return c.body(null, 204);
});
