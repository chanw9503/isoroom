import { createInquiryBodySchema } from '@shared/schemas/inquiry';
import { systemClock } from '@shared/time/kst';
import { Hono } from 'hono';

import { getDb } from '../db/client';
import type { AppEnv } from '../env';
import { AppError } from '../errors/app-error';
import { parseInput } from '../lib/parse-input';
import { assertHuman } from '../middleware/turnstile';
import { createInquiry } from '../services/inquiry';

/** 손님 아트홀 문의 */
export const publicInquiries = new Hono<AppEnv>().post('/inquiries', async (c) => {
  const raw: unknown = await c.req.json().catch(() => {
    throw new AppError('VALIDATION');
  });
  const { turnstileToken, ...input } = parseInput(createInquiryBodySchema, raw);
  await assertHuman(c.env.TURNSTILE_SECRET, {
    token: turnstileToken,
    ip: c.req.header('CF-Connecting-IP') ?? null,
  });
  const result = await createInquiry(getDb(c.env), systemClock, input, {
    studioId: c.env.STUDIO_ID,
  });
  return c.json(result, 201);
});
