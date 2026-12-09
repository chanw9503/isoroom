import { createBookingBodySchema } from '@shared/schemas/booking';
import { systemClock } from '@shared/time/kst';
import { Hono } from 'hono';
import { createMiddleware } from 'hono/factory';
import { z } from 'zod';

import { getDb } from '../db/client';
import type { AppEnv } from '../env';
import { AppError } from '../errors/app-error';
import { parseInput } from '../lib/parse-input';
import { PRIVATE_PAGE_HEADERS } from '../lib/private-page';
import { customerOf, requireCustomer } from '../middleware/customer-auth';
import { assertHuman } from '../middleware/turnstile';
import { createBooking, getBookingForGuest } from '../services/booking';

const idempotencyHeaderSchema = z.object({ idempotencyKey: z.uuid() });

/** 확인 페이지는 다른 사이트로 주소가 새지 않고 검색에 잡히지 않게 한다 (성공·실패 모두) */
const privatePage = createMiddleware<AppEnv>(async (c, next) => {
  await next();
  for (const [name, value] of Object.entries(PRIVATE_PAGE_HEADERS)) c.header(name, value);
});

/** 손님 예약 신청과 확인 */
export const publicBookings = new Hono<AppEnv>()
  .get('/bookings/:code', privatePage, async (c) => {
    const view = await getBookingForGuest(getDb(c.env), systemClock, {
      studioId: c.env.STUDIO_ID,
      code: c.req.param('code'),
      token: c.req.header('X-Booking-Token'),
    });
    return c.json(view);
  })
  .post('/bookings', requireCustomer, async (c) => {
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
      hostname: new URL(c.req.url).hostname,
    });

    const { booking, token, replayed } = await createBooking(getDb(c.env), systemClock, input, {
      studioId: c.env.STUDIO_ID,
      idempotencyKey,
      tokenSecret: c.env.BOOKING_TOKEN_SECRET,
      customerId: customerOf(c).id,
    });
    return c.json({ booking, token }, replayed ? 200 : 201);
  });
