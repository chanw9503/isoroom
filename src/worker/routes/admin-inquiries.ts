import {
  adminInquiryListQuerySchema,
  approveInquiryBodySchema,
  rejectInquiryBodySchema,
} from '@shared/schemas/admin';
import { systemClock } from '@shared/time/kst';
import { Hono } from 'hono';

import { getDb } from '../db/client';
import type { AppEnv } from '../env';
import { AppError } from '../errors/app-error';
import { parseInput } from '../lib/parse-input';
import { ownerEmailOf } from '../middleware/admin-auth';
import { approveInquiry, listInquiries, rejectInquiry } from '../services/inquiry';

async function jsonBody(c: { req: { json(): Promise<unknown> } }): Promise<unknown> {
  return c.req.json().catch(() => {
    throw new AppError('VALIDATION');
  });
}

/** 사장님 아트홀 문의 처리. 인증은 app.ts에서 /admin/* 전체에 붙인다 (admin-auth). */
export const adminInquiries = new Hono<AppEnv>()
  .get('/admin/inquiries', async (c) => {
    const { status } = parseInput(adminInquiryListQuerySchema, c.req.query());
    const inquiries = await listInquiries(getDb(c.env), systemClock, {
      studioId: c.env.STUDIO_ID,
      status,
    });
    return c.json({ inquiries });
  })
  .post('/admin/inquiries/:id/approve', async (c) => {
    const input = parseInput(approveInquiryBodySchema, await jsonBody(c));
    const booking = await approveInquiry(getDb(c.env), systemClock, {
      ...input,
      studioId: c.env.STUDIO_ID,
      inquiryId: c.req.param('id'),
      ownerEmail: ownerEmailOf(c),
      tokenSecret: c.env.BOOKING_TOKEN_SECRET,
    });
    return c.json(booking);
  })
  .post('/admin/inquiries/:id/reject', async (c) => {
    const { reason } = parseInput(rejectInquiryBodySchema, await jsonBody(c));
    const result = await rejectInquiry(getDb(c.env), systemClock, {
      studioId: c.env.STUDIO_ID,
      inquiryId: c.req.param('id'),
      ownerEmail: ownerEmailOf(c),
      reason,
    });
    return c.json(result);
  });
