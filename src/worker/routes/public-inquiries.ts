import { createInquiryBodySchema } from '@shared/schemas/inquiry';
import { systemClock } from '@shared/time/kst';
import { Hono } from 'hono';
import { z } from 'zod';

import { getDb } from '../db/client';
import type { AppEnv } from '../env';
import { AppError } from '../errors/app-error';
import { parseInput } from '../lib/parse-input';
import { customerOf, requireCustomer } from '../middleware/customer-auth';
import { assertHuman } from '../middleware/turnstile';
import { createInquiry } from '../services/inquiry';

const idempotencyHeaderSchema = z.object({ idempotencyKey: z.uuid() });

/** 손님 아트홀 문의. 화면은 문의 한 번마다 Idempotency-Key를 하나 만들고 재시도에 같은 키를 쓴다. */
export const publicInquiries = new Hono<AppEnv>().post('/inquiries', requireCustomer, async (c) => {
  const { idempotencyKey } = parseInput(idempotencyHeaderSchema, {
    idempotencyKey: c.req.header('Idempotency-Key'),
  });
  const raw: unknown = await c.req.json().catch(() => {
    throw new AppError('VALIDATION');
  });
  const { turnstileToken, ...input } = parseInput(createInquiryBodySchema, raw);
  await assertHuman(c.env.TURNSTILE_SECRET, {
    token: turnstileToken,
    idempotencyKey,
    ip: c.req.header('CF-Connecting-IP') ?? null,
    hostname: new URL(c.req.url).hostname,
  });
  const { inquiryId, replayed } = await createInquiry(getDb(c.env), systemClock, input, {
    studioId: c.env.STUDIO_ID,
    idempotencyKey,
    customerId: customerOf(c).id,
  });
  return c.json({ inquiryId }, replayed ? 200 : 201);
});
