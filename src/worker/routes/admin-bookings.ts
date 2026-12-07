import { adminBookingListQuerySchema, quickBookingBodySchema } from '@shared/schemas/admin';
import { systemClock } from '@shared/time/kst';
import { Hono } from 'hono';

import { getDb } from '../db/client';
import type { AppEnv } from '../env';
import { AppError } from '../errors/app-error';
import { parseInput } from '../lib/parse-input';
import { ownerEmailOf } from '../middleware/admin-auth';
import {
  cancelBooking,
  confirmBooking,
  createQuickBooking,
  getBookingDetail,
  listBookings,
  listBookingsInRange,
  listPendingBookings,
} from '../services/admin-booking';

/** 사장님 예약 관리. 인증은 app.ts에서 /admin/* 전체에 붙인다 (admin-auth). */
export const adminBookings = new Hono<AppEnv>()
  .get('/admin/bookings', async (c) => {
    const query = parseInput(adminBookingListQuerySchema, c.req.query());
    const db = getDb(c.env);
    const studioId = c.env.STUDIO_ID;
    const bookings =
      'date' in query
        ? await listBookings(db, systemClock, { studioId, date: query.date })
        : await listBookingsInRange(db, systemClock, { studioId, ...query });
    return c.json({ bookings });
  })
  // /admin/bookings/:id 보다 먼저 둔다 (아니면 'pending'을 예약 id로 읽는다)
  .get('/admin/bookings/pending', async (c) => {
    const bookings = await listPendingBookings(getDb(c.env), systemClock, {
      studioId: c.env.STUDIO_ID,
    });
    return c.json({ bookings });
  })
  .get('/admin/bookings/:id', async (c) => {
    const booking = await getBookingDetail(getDb(c.env), systemClock, {
      studioId: c.env.STUDIO_ID,
      bookingId: c.req.param('id'),
    });
    return c.json(booking);
  })
  .post('/admin/bookings', async (c) => {
    const raw: unknown = await c.req.json().catch(() => {
      throw new AppError('VALIDATION');
    });
    const input = parseInput(quickBookingBodySchema, raw);
    const booking = await createQuickBooking(getDb(c.env), systemClock, input, {
      studioId: c.env.STUDIO_ID,
      ownerEmail: ownerEmailOf(c),
    });
    return c.json(booking, 201);
  })
  .post('/admin/bookings/:id/confirm', async (c) => {
    const booking = await confirmBooking(getDb(c.env), systemClock, {
      studioId: c.env.STUDIO_ID,
      bookingId: c.req.param('id'),
      ownerEmail: ownerEmailOf(c),
    });
    return c.json(booking);
  })
  .post('/admin/bookings/:id/cancel', async (c) => {
    const booking = await cancelBooking(getDb(c.env), systemClock, {
      studioId: c.env.STUDIO_ID,
      bookingId: c.req.param('id'),
      ownerEmail: ownerEmailOf(c),
    });
    return c.json(booking);
  });
