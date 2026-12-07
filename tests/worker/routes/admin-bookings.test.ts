import {
  adminBookingDetailSchema,
  adminBookingListSchema,
  adminBookingSchema,
  adminMeSchema,
} from '@shared/schemas/admin';
import { app } from '@worker/app';
import { getDb } from '@worker/db/client';
import { env } from 'cloudflare:workers';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';

import { accessKeys, TEST_ACCESS } from '../../support/access-jwt';
import { insertBooking, insertRoom, insertStudio } from '../../support/builders';

/** 사장님 Worker(env.admin)의 설정: 관리자 API를 열고 Access 값을 넣은 상태 (ADR 31) */
const accessEnv = {
  ...env,
  ADMIN_ENABLED: '1',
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
    ['GET', '/api/admin/bookings?from=2026-12-07&to=2026-12-13'],
    ['GET', '/api/admin/bookings/any'],
    ['GET', '/api/admin/bookings/pending'],
    ['GET', '/api/admin/me'],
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

  it('빠른 입력의 출처가 웹(web)이면 400 VALIDATION이고, 금액을 넣어도 VALIDATION이다', async () => {
    // 준비
    const headers = { ...(await authHeaders()), 'Content-Type': 'application/json' };
    const body = { roomId: 'x', date: '2026-12-07', hours: [14] };

    // 실행
    const web = await app.request(
      '/api/admin/bookings',
      { method: 'POST', headers, body: JSON.stringify({ ...body, source: 'web' }) },
      accessEnv,
    );
    const amount = await app.request(
      '/api/admin/bookings',
      { method: 'POST', headers, body: JSON.stringify({ ...body, source: 'phone', amount: 1 }) },
      accessEnv,
    );

    // 확인
    expect(web.status).toBe(400);
    expect(await web.json()).toMatchObject({
      code: 'VALIDATION',
      fields: { source: 'VALIDATION' },
    });
    expect(amount.status).toBe(400);
  });

  it('인증되면 빠른 입력을 받아 201과 확정 예약을 돌려준다', async () => {
    // 준비
    const db = getDb(env);
    const room = await insertRoom(db, { studioId: env.STUDIO_ID, id: `${env.STUDIO_ID}_quick` });
    const headers = { ...(await authHeaders()), 'Content-Type': 'application/json' };

    // 실행
    const res = await app.request(
      '/api/admin/bookings',
      {
        method: 'POST',
        headers,
        body: JSON.stringify({ roomId: room.id, date: '2099-01-01', hours: [14], source: 'naver' }),
      },
      accessEnv,
    );

    // 확인
    expect(res.status).toBe(201);
    expect(adminBookingSchema.parse(await res.json())).toMatchObject({
      status: 'confirmed',
      source: 'naver',
    });
  });
  it('빠른 입력 상태는 확정·입금 대기만 받고, 기한·입금자명은 받지 않는다 (400 VALIDATION)', async () => {
    // 준비
    const headers = { ...(await authHeaders()), 'Content-Type': 'application/json' };
    const base = {
      roomId: 'any',
      date: '2099-01-01',
      hours: [14],
      source: 'naver',
      name: '홍길동',
    };
    const post = (body: object) =>
      app.request(
        '/api/admin/bookings',
        { method: 'POST', headers, body: JSON.stringify(body) },
        accessEnv,
      );

    // 실행
    const cancelled = await post({ ...base, status: 'cancelled' });
    const deadline = await post({ ...base, status: 'pending_payment', depositDeadlineAt: 1 });
    const payer = await post({ ...base, status: 'pending_payment', payerName: '아무개' });

    // 확인
    expect(cancelled.status).toBe(400);
    expect(await cancelled.json()).toMatchObject({ fields: { status: 'VALIDATION' } });
    expect(deadline.status).toBe(400);
    expect(payer.status).toBe(400);
  });

  it('입금 대기로 빠른 입력하면 201과 입금 대기 예약을 돌려준다', async () => {
    // 준비
    const db = getDb(env);
    const room = await insertRoom(db, {
      studioId: env.STUDIO_ID,
      id: `${env.STUDIO_ID}_quick_pending`,
    });
    const headers = { ...(await authHeaders()), 'Content-Type': 'application/json' };

    // 실행
    const res = await app.request(
      '/api/admin/bookings',
      {
        method: 'POST',
        headers,
        body: JSON.stringify({
          roomId: room.id,
          date: '2099-01-01',
          hours: [14],
          source: 'phone',
          name: '홍길동',
          phone: '010-9876-5432',
          status: 'pending_payment',
        }),
      },
      accessEnv,
    );

    // 확인
    expect(res.status).toBe(201);
    expect(adminBookingSchema.parse(await res.json())).toMatchObject({
      status: 'pending_payment',
      source: 'phone',
    });
  });

  it('목록은 from·to로 여러 날짜를 받고, 날짜와 범위를 함께 주거나 하나만 주면 400 VALIDATION이다', async () => {
    // 준비
    const headers = await authHeaders();

    // 실행
    const range = await app.request(
      '/api/admin/bookings?from=2026-12-07&to=2026-12-13',
      { headers },
      accessEnv,
    );
    const both = await app.request(
      '/api/admin/bookings?date=2026-12-07&from=2026-12-07&to=2026-12-13',
      { headers },
      accessEnv,
    );
    const onlyFrom = await app.request(
      '/api/admin/bookings?from=2026-12-07',
      { headers },
      accessEnv,
    );

    // 확인
    expect(range.status).toBe(200);
    expect(adminBookingListSchema.parse(await range.json())).toHaveProperty('bookings');
    expect(both.status).toBe(400);
    expect(onlyFrom.status).toBe(400);
  });

  it('인증되면 예약 상세를 이력과 함께 주고, 없는 예약이면 404 NOT_FOUND다', async () => {
    // 준비
    const db = getDb(env);
    const room = await insertRoom(db, { studioId: env.STUDIO_ID, id: `${env.STUDIO_ID}_detail` });
    const booking = await insertBooking(db, {
      studioId: env.STUDIO_ID,
      roomId: room.id,
      date: '2099-01-02',
    });
    const headers = await authHeaders();

    // 실행
    const found = await app.request(`/api/admin/bookings/${booking.id}`, { headers }, accessEnv);
    const missing = await app.request('/api/admin/bookings/nope', { headers }, accessEnv);

    // 확인
    expect(found.status).toBe(200);
    expect(adminBookingDetailSchema.parse(await found.json())).toMatchObject({
      id: booking.id,
      events: [],
    });
    expect(missing.status).toBe(404);
  });
  it('인증되면 /api/admin/me 가 사장님 이메일을 준다', async () => {
    // 준비
    const headers = await authHeaders();

    // 실행
    const res = await app.request('/api/admin/me', { headers }, accessEnv);

    // 확인
    expect(res.status).toBe(200);
    expect(adminMeSchema.parse(await res.json())).toEqual({ email: 'owner@example.com' });
  });

  it('인증되면 입금 대기 목록을 주고, 예약 상세 주소(:id)로 잘못 가지 않는다', async () => {
    // 준비: 실제 시계로 기한 전인 입금 대기
    const db = getDb(env);
    const room = await insertRoom(db, { studioId: env.STUDIO_ID, id: `${env.STUDIO_ID}_pending` });
    const booking = await insertBooking(db, {
      studioId: env.STUDIO_ID,
      roomId: room.id,
      date: '2099-01-03',
      depositDeadlineAt: Number.MAX_SAFE_INTEGER,
    });

    // 실행
    const res = await app.request(
      '/api/admin/bookings/pending',
      { headers: await authHeaders() },
      accessEnv,
    );

    // 확인
    expect(res.status).toBe(200);
    const { bookings } = adminBookingListSchema.parse(await res.json());
    expect(bookings.map((b) => b.id)).toContain(booking.id);
    expect(bookings.every((b) => b.status === 'pending_payment')).toBe(true);
  });
});
