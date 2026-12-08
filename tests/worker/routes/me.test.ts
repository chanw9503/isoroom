import { app } from '@worker/app';
import { bookingToken, hashToken } from '@worker/lib/token';
import { getDb } from '@worker/db/client';
import { bookings, inquiries, users } from '@worker/db/schema';
import { env } from 'cloudflare:workers';
import { eq } from 'drizzle-orm';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';

import { newEmail, ORIGIN, signIn } from '../../support/auth';
import { insertBooking, insertInquiry, insertRoom, insertStudio } from '../../support/builders';

const ROOM = `${env.STUDIO_ID}_me-room`;

function call(path: string, cookie: string | null, init: RequestInit = {}) {
  return app.request(
    `/api/me${path}`,
    { ...init, headers: { Origin: ORIGIN, ...(cookie ? { Cookie: cookie } : {}) } },
    env,
  );
}

async function userIdOf(email: string) {
  const [row] = await getDb(env).select().from(users).where(eq(users.email, email));
  if (!row) throw new Error('손님 없음');
  return row.id;
}

describe('내 정보 API', () => {
  beforeAll(async () => {
    const db = getDb(env);
    await insertStudio(db, { id: env.STUDIO_ID });
    await insertRoom(db, { studioId: env.STUDIO_ID, id: ROOM });
  });
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('로그인하지 않으면 401 UNAUTHENTICATED', async () => {
    // 실행
    const res = await call('', null);

    // 확인
    expect(res.status).toBe(401);
    expect(((await res.json()) as { code: string }).code).toBe('UNAUTHENTICATED');
  });

  it('지난 예약이 없으면 이메일만 주고 lastGuest는 null이다', async () => {
    // 준비
    const email = newEmail('me-empty');
    const cookie = await signIn(email);

    // 실행
    const res = await call('', cookie);

    // 확인
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ email, lastGuest: null });
  });

  it('이 손님의 가장 최근 예약 이름·연락처·이메일을 준다', async () => {
    // 준비
    const email = newEmail('me-last');
    const cookie = await signIn(email);
    const customerId = await userIdOf(email);
    const db = getDb(env);
    await insertBooking(db, {
      studioId: env.STUDIO_ID,
      roomId: ROOM,
      hours: [10],
      customerId,
      customerName: '옛이름',
      createdAt: 1,
    });
    await insertBooking(db, {
      studioId: env.STUDIO_ID,
      roomId: ROOM,
      hours: [11],
      customerId,
      customerName: '김하늘',
      phoneNormalized: '01012345678',
      email: 'sky@example.com',
      createdAt: 2,
    });

    // 실행
    const res = await call('', cookie);

    // 확인
    expect(await res.json()).toEqual({
      email,
      lastGuest: { name: '김하늘', phone: '01012345678', email: 'sky@example.com' },
    });
  });

  it('내 예약 목록에는 이 손님의 예약만 나온다', async () => {
    // 준비
    const mine = newEmail('mine');
    const cookie = await signIn(mine);
    const other = newEmail('other');
    await signIn(other);
    const db = getDb(env);
    const a = await insertBooking(db, {
      studioId: env.STUDIO_ID,
      roomId: ROOM,
      hours: [12],
      customerId: await userIdOf(mine),
    });
    await insertBooking(db, {
      studioId: env.STUDIO_ID,
      roomId: ROOM,
      hours: [13],
      customerId: await userIdOf(other),
    });

    // 실행
    const res = await call('/bookings', cookie);

    // 확인
    expect(res.status).toBe(200);
    const body = (await res.json()) as { bookings: { code: string }[] };
    expect(body.bookings.map((b) => b.code)).toEqual([a.code]);
  });

  it('입금 기한이 지난 입금 대기는 내 예약 목록에서 expired로 나온다', async () => {
    // 준비: 기한이 UTC 밀리초 1(아주 옛날)인 입금 대기
    const email = newEmail('me-late');
    const cookie = await signIn(email);
    await insertBooking(getDb(env), {
      studioId: env.STUDIO_ID,
      roomId: ROOM,
      hours: [16],
      customerId: await userIdOf(email),
      depositDeadlineAt: 1,
    });

    // 실행
    const res = await call('/bookings', cookie);

    // 확인
    const body = (await res.json()) as { bookings: { status: string }[] };
    expect(body.bookings.map((b) => b.status)).toEqual(['expired']);
  });

  it('내 예약마다 확인 링크 토큰을 준다 (내 예약 화면에서 확인 페이지로 열기)', async () => {
    // 준비
    const email = newEmail('me-token');
    const cookie = await signIn(email);
    // 준비 데이터의 토큰 해시는 가짜라, 실제 확인 링크처럼 비밀값으로 만든 토큰의 해시를 넣는다
    const id = 'booking-me-token';
    const booking = await insertBooking(getDb(env), {
      id,
      studioId: env.STUDIO_ID,
      roomId: ROOM,
      hours: [17],
      customerId: await userIdOf(email),
      tokenHash: await hashToken(await bookingToken(env.BOOKING_TOKEN_SECRET, id)),
    });

    // 실행
    const res = await call('/bookings', cookie);
    const [item] = ((await res.json()) as { bookings: { code: string; token: string }[] }).bookings;

    // 확인: 그 토큰으로 확인 페이지 API가 열린다
    const view = await app.request(
      `/api/bookings/${booking.code}`,
      { headers: { 'X-Booking-Token': item!.token } },
      env,
    );
    expect(view.status).not.toBe(404);
  });

  it('하루가 지난 세션으로 부르면 로그인 쿠키를 7일로 다시 늘려 준다', async () => {
    // 준비: 세션을 하루 넘게 전에 갱신한 것으로 돌린다
    const email = newEmail('me-refresh');
    const cookie = await signIn(email);
    await env.DB.prepare(
      'UPDATE sessions SET updated_at = 0, expires_at = expires_at - 172800000 WHERE user_id = ?',
    )
      .bind(await userIdOf(email))
      .run();

    // 실행
    const res = await call('', cookie);

    // 확인
    expect(res.status).toBe(200);
    const setCookie = res.headers.getSetCookie().join('\n');
    expect(setCookie).toContain('isoroom.session_token=');
    expect(setCookie).toMatch(/Max-Age=604800/);
  });

  it('만료된 세션으로는 예약 정보를 볼 수 없다 (401)', async () => {
    // 준비
    const email = newEmail('me-expired');
    const cookie = await signIn(email);
    await env.DB.prepare('UPDATE sessions SET expires_at = 1 WHERE user_id = ?')
      .bind(await userIdOf(email))
      .run();

    // 실행
    const res = await call('', cookie);

    // 확인
    expect(res.status).toBe(401);
  });

  describe('회원 탈퇴', () => {
    it('손님 줄이 지워지고 지난 예약·문의는 남되 customer_id가 빈다', async () => {
      // 준비
      const email = newEmail('bye');
      const cookie = await signIn(email);
      const customerId = await userIdOf(email);
      const db = getDb(env);
      const booking = await insertBooking(db, {
        studioId: env.STUDIO_ID,
        roomId: ROOM,
        hours: [15],
        customerId,
      });
      const inquiry = await insertInquiry(db, {
        studioId: env.STUDIO_ID,
        roomId: ROOM,
        customerId,
      });

      // 실행
      const res = await call('', cookie, { method: 'DELETE' });

      // 확인
      expect(res.status).toBe(204);
      expect(await db.select().from(users).where(eq(users.id, customerId))).toEqual([]);
      const [kept] = await db.select().from(bookings).where(eq(bookings.id, booking.id));
      expect(kept?.customerId).toBeNull();
      const [keptInquiry] = await db.select().from(inquiries).where(eq(inquiries.id, inquiry.id));
      expect(keptInquiry?.customerId).toBeNull();
    });

    it('탈퇴한 손님의 쿠키로는 로그인으로 보지 않는다', async () => {
      // 준비
      const cookie = await signIn(newEmail('gone'));
      await call('', cookie, { method: 'DELETE' });

      // 실행
      const res = await call('', cookie);

      // 확인
      expect(res.status).toBe(401);
    });
  });
});
