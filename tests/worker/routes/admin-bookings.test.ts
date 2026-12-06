import { adminBookingListSchema, adminBookingSchema } from '@shared/schemas/admin';
import { app } from '@worker/app';
import { getDb } from '@worker/db/client';
import { env } from 'cloudflare:workers';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';

import { accessKeys, TEST_ACCESS } from '../../support/access-jwt';
import { insertBooking, insertRoom, insertStudio } from '../../support/builders';

const accessEnv = {
  ...env,
  ACCESS_TEAM_DOMAIN: TEST_ACCESS.teamDomain,
  ACCESS_AUD: TEST_ACCESS.aud,
};

describe('사장님 예약 API', () => {
  beforeAll(async () => {
    await insertStudio(getDb(env), { id: env.STUDIO_ID });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  async function authHeaders() {
    const keys = await accessKeys();
    vi.spyOn(globalThis, 'fetch').mockImplementation(async () => Response.json(keys.jwks));
    return { 'Cf-Access-Jwt-Assertion': await keys.token() };
  }

  it.each([
    ['GET', '/api/admin/bookings?date=2026-12-07'],
    ['POST', '/api/admin/bookings'],
    ['POST', '/api/admin/bookings/any/confirm'],
    ['POST', '/api/admin/bookings/any/cancel'],
    ['POST', '/api/admin/inquiries/any/approve'],
    ['POST', '/api/admin/inquiries/any/reject'],
  ])('%s %s 는 인증 없이 401 UNAUTHENTICATED다', async (method, path) => {
    // 실행
    const res = await app.request(path, { method }, accessEnv);

    // 확인
    expect(res.status).toBe(401);
    expect(await res.json()).toMatchObject({ code: 'UNAUTHENTICATED' });
  });

  it('인증되면 입금을 확인하고 바뀐 예약을 돌려준다', async () => {
    // 준비: 실제 시계로 기한 전인 예약
    const db = getDb(env);
    const room = await insertRoom(db, { studioId: env.STUDIO_ID, id: `${env.STUDIO_ID}_r1` });
    const booking = await insertBooking(db, {
      studioId: env.STUDIO_ID,
      roomId: room.id,
      date: '2099-01-01',
      depositDeadlineAt: Number.MAX_SAFE_INTEGER,
    });

    // 실행
    const res = await app.request(
      `/api/admin/bookings/${booking.id}/confirm`,
      { method: 'POST', headers: await authHeaders() },
      accessEnv,
    );

    // 확인
    expect(res.status).toBe(200);
    expect(adminBookingSchema.parse(await res.json())).toMatchObject({
      id: booking.id,
      status: 'confirmed',
    });
  });

  it('목록은 날짜를 받고, 날짜가 없으면 400 VALIDATION이다', async () => {
    // 준비
    const headers = await authHeaders();

    // 실행
    const ok = await app.request('/api/admin/bookings?date=2026-12-07', { headers }, accessEnv);
    const bad = await app.request('/api/admin/bookings', { headers }, accessEnv);

    // 확인
    expect(ok.status).toBe(200);
    expect(adminBookingListSchema.parse(await ok.json())).toHaveProperty('bookings');
    expect(bad.status).toBe(400);
    expect(await bad.json()).toMatchObject({ code: 'VALIDATION' });
  });
});
