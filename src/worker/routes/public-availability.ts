import { availabilityQuerySchema } from '@shared/schemas/availability';
import { systemClock } from '@shared/time/kst';
import { Hono } from 'hono';

import { getDb } from '../db/client';
import type { AppEnv } from '../env';
import { parseInput } from '../lib/parse-input';
import { getAvailability } from '../services/availability';

/** 손님용 빈 시간 조회. 읽기만 한다. */
export const publicAvailability = new Hono<AppEnv>().get('/availability', async (c) => {
  const { date } = parseInput(availabilityQuerySchema, c.req.query());
  const result = await getAvailability(getDb(c.env), systemClock, {
    studioId: c.env.STUDIO_ID,
    date,
  });
  return c.json(result);
});
