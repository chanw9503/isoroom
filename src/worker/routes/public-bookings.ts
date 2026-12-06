import { createBookingBodySchema } from '@shared/schemas/booking';
import { systemClock } from '@shared/time/kst';
import { Hono } from 'hono';
import { z } from 'zod';

import { getDb } from '../db/client';
import type { AppEnv } from '../env';
import { AppError } from '../errors/app-error';
import { parseInput } from '../lib/parse-input';
import { assertHuman } from '../middleware/turnstile';
import { createBooking } from '../services/booking';

const idempotencyHeaderSchema = z.object({ idempotencyKey: z.uuid() });

/** 손님 예약 신청 */
export const publicBookings = new Hono<AppEnv>().post('/bookings', async (c) => {
  const { idempotencyKey } = parseInput(idempotencyHeaderSchema, {
    idempotencyKey: c.req.header('Idempotency-Key'),
  });
  const raw: unknown = await c.req.json().catch(() => {
    throw new AppError('VALIDATION');
  });
  const { turnstileToken, ...input } = parseInput(createBookingBodySchema, raw);
  await assertHuman(c.env.TURNSTILE_SECRET, {
    token: turnstileToken,
    idempotencyKey,
    ip: c.req.header('CF-Connecting-IP') ?? null,
  });

  const { booking, token, replayed } = await createBooking(getDb(c.env), systemClock, input, {
    studioId: c.env.STUDIO_ID,
    idempotencyKey,
  });
  return c.json({ booking, token }, replayed ? 200 : 201);
});
