import { Hono } from 'hono';

import { getDb } from '../db/client';
import type { AppEnv } from '../env';
import { customerOf, requireCustomer } from '../middleware/customer-auth';
import { deleteCustomer, getMe, listMyBookings } from '../services/customer';

/** 로그인한 손님의 정보·예약·탈퇴 (ADR 38) */
export const me = new Hono<AppEnv>()
  .use('/me', requireCustomer)
  .use('/me/*', requireCustomer)
  .get('/me', async (c) => c.json(await getMe(getDb(c.env), c.env.STUDIO_ID, customerOf(c))))
  .get('/me/bookings', async (c) =>
    c.json(await listMyBookings(getDb(c.env), c.env.STUDIO_ID, customerOf(c).id)),
  )
  .delete('/me', async (c) => {
    await deleteCustomer(getDb(c.env), customerOf(c).id);
    return c.body(null, 204);
  });
