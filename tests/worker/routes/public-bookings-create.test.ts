import { bookingPublicSchema } from '@shared/schemas/booking';
import { problemDetailsSchema } from '@shared/errors/problem-details';
import { addDays, systemClock, todayOf } from '@shared/time/kst';
import { app } from '@worker/app';
import { getDb } from '@worker/db/client';
import { bookings, users } from '@worker/db/schema';
import { env } from 'cloudflare:workers';
import { eq } from 'drizzle-orm';
import { testClient } from 'hono/testing';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';

import { newEmail, ORIGIN, signIn } from '../../support/auth';
import { insertRoom, insertStudio } from '../../support/builders';

const SITEVERIFY = 'https://challenges.cloudflare.com/turnstile/v0/siteverify';
// API는 실제 시계를 쓰므로 날짜는 오늘 기준 내일로 만든다
const date = addDays(todayOf(systemClock), 1);
const createdSchema = z.object({ booking: bookingPublicSchema, token: z.string() });

/** 로그인한 손님의 쿠키 (예약 신청은 로그인 필수, ADR 38) */
let cookie = '';
let customerEmail = '';
let roomSeq = 0;
let phoneSeq = 0;

/** Turnstile 검증 서버 흉내 (실제 외부 호출 금지, testing.md) */
function fakeTurnstile(success: boolean) {
  return vi.spyOn(globalThis, 'fetch').mockImplementation(async (request) => {
    const url = request instanceof Request ? request.url : String(request);
    if (url !== SITEVERIFY) throw new Error(`예상 못 한 외부 호출: ${url}`);
    return Response.json({ success, 'error-codes': success ? [] : ['invalid-input-response'] });
  });
}

async function newRoom() {
  return insertRoom(getDb(env), {
    studioId: env.STUDIO_ID,
    id: `${env.STUDIO_ID}_api-${(roomSeq += 1)}`,
  });
}

function body(roomId: string, over: Record<string, unknown> = {}) {
  return {
    roomId,
    date,
    hours: [14, 15],
    name: '홍길동',
    phone: `010-4444-${String((phoneSeq += 1)).padStart(4, '0')}`,
    email: 'guest@example.com',
    headcount: 2,
    turnstileToken: 'XXXX.DUMMY.TOKEN.XXXX',
    ...over,
  };
}

function post(
  json: unknown,
  key: string | null = crypto.randomUUID(),
  session: string | null = cookie,
) {
  return app.request(
    '/api/bookings',
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Origin: ORIGIN,
        ...(session === null ? {} : { Cookie: session }),
        ...(key === null ? {} : { 'Idempotency-Key': key }),
      },
      body: typeof json === 'string' ? json : JSON.stringify(json),
    },
    env,
  );
}

describe('예약 신청 API', () => {
  beforeAll(async () => {
    await insertStudio(getDb(env), { id: env.STUDIO_ID });
    customerEmail = newEmail('booker');
    cookie = await signIn(customerEmail);
  });
  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('로그인', () => {
    it('로그인 쿠키 없이 예약을 신청하면 401 UNAUTHENTICATED이고 장부에 아무것도 남지 않는다', async () => {
      // 준비
      fakeTurnstile(true);
      const room = await newRoom();

      // 실행
      const res = await post(body(room.id), crypto.randomUUID(), null);

      // 확인
      expect(res.status).toBe(401);
      expect(((await res.json()) as { code: string }).code).toBe('UNAUTHENTICATED');
      const saved = await getDb(env).select().from(bookings).where(eq(bookings.roomId, room.id));
      expect(saved).toEqual([]);
    });

    it('로그인한 손님의 예약은 customer_id가 그 손님으로 저장된다', async () => {
      // 준비
      fakeTurnstile(true);
      const room = await newRoom();
      const [customer] = await getDb(env)
        .select()
        .from(users)
        .where(eq(users.email, customerEmail));

      // 실행
      const res = await post(body(room.id));

      // 확인
      expect(res.status).toBe(201);
      const [saved] = await getDb(env).select().from(bookings).where(eq(bookings.roomId, room.id));
      expect(saved?.customerId).toBe(customer?.id);
    });
  });

  describe('정상 신청', () => {
    it('201로 예약 정보와 확인 토큰을 준다', async () => {
      // 준비
      fakeTurnstile(true);
      const room = await newRoom();
      const client = testClient(app, env);

      // 실행
      const res = await client.api.bookings.$post(
        { json: body(room.id) },
        { headers: { 'Idempotency-Key': crypto.randomUUID(), Cookie: cookie, Origin: ORIGIN } },
      );

      // 확인
      expect(res.status).toBe(201);
      const created = createdSchema.parse(await res.json());
      expect(created.booking).toMatchObject({ roomId: room.id, status: 'pending_payment' });
      expect(created.token.length).toBeGreaterThanOrEqual(22);
    });

    it('봇 검사는 같은 중복 방지 키로 확인한다 (재시도에 같은 봇 검사 토큰을 써도 되게)', async () => {
      // 준비
      const fetchSpy = fakeTurnstile(true);
      const room = await newRoom();
      const key = crypto.randomUUID();

      // 실행
      await post(body(room.id), key);

      // 확인
      const [call] = fetchSpy.mock.calls;
      const form = call?.[1]?.body;
      expect(form).toBeInstanceOf(FormData);
      expect((form as FormData).get('idempotency_key')).toBe(key);
      expect((form as FormData).get('response')).toBe('XXXX.DUMMY.TOKEN.XXXX');
    });
  });

  describe('같은 중복 방지 키', () => {
    it('두 번 보내면 예약은 하나이고, 두 번째는 200으로 같은 예약을 준다', async () => {
      // 준비
      fakeTurnstile(true);
      const room = await newRoom();
      const key = crypto.randomUUID();
      const json = body(room.id);
      const first = await post(json, key);

      // 실행
      const second = await post(json, key);

      // 확인
      expect(first.status).toBe(201);
      expect(second.status).toBe(200);
      const a = createdSchema.parse(await first.json());
      const b = createdSchema.parse(await second.json());
      expect(b.booking).toEqual(a.booking);
      const rows = await getDb(env).select().from(bookings).where(eq(bookings.roomId, room.id));
      expect(rows).toHaveLength(1);
    });

    it('같은 키·같은 본문이라도 다른 계정이 보내면 409 IDEMPOTENCY_MISMATCH다 (남의 예약 토큰을 주지 않음)', async () => {
      // 준비
      fakeTurnstile(true);
      const room = await newRoom();
      const key = crypto.randomUUID();
      const json = body(room.id);
      await post(json, key);
      const other = await signIn(newEmail('other-booker'));

      // 실행
      const res = await post(json, key, other);

      // 확인
      expect(res.status).toBe(409);
      expect(await res.json()).toMatchObject({ code: 'IDEMPOTENCY_MISMATCH' });
    });

    it('키는 같은데 본문이 다르면 409 IDEMPOTENCY_MISMATCH다', async () => {
      // 준비
      fakeTurnstile(true);
      const room = await newRoom();
      const key = crypto.randomUUID();
      const json = body(room.id);
      await post(json, key);

      // 실행
      const res = await post({ ...json, hours: [18] }, key);

      // 확인
      expect(res.status).toBe(409);
      expect(await res.json()).toMatchObject({ code: 'IDEMPOTENCY_MISMATCH' });
    });

    it('키가 없거나 UUID가 아니면 400 VALIDATION이다', async () => {
      // 준비
      fakeTurnstile(true);
      const room = await newRoom();

      // 실행
      const missing = await post(body(room.id), null);
      const malformed = await post(body(room.id), 'abc');

      // 확인
      expect(missing.status).toBe(400);
      expect(await missing.json()).toMatchObject({
        code: 'VALIDATION',
        fields: { idempotencyKey: 'VALIDATION' },
      });
      expect(malformed.status).toBe(400);
    });
  });

  describe('막는 요청', () => {
    it('봇 검사에 실패하면 403 BOT_CHECK_FAILED이고 아무것도 저장하지 않는다', async () => {
      // 준비
      fakeTurnstile(false);
      const room = await newRoom();

      // 실행
      const res = await post(body(room.id));

      // 확인
      expect(res.status).toBe(403);
      expect(await res.json()).toMatchObject({ code: 'BOT_CHECK_FAILED' });
      const rows = await getDb(env).select().from(bookings).where(eq(bookings.roomId, room.id));
      expect(rows).toEqual([]);
    });

    it('모르는 필드(amount)가 있으면 400 VALIDATION이고 fields에 그 이름이 있다', async () => {
      // 준비
      fakeTurnstile(true);
      const room = await newRoom();

      // 실행
      const res = await post(body(room.id, { amount: 1 }));

      // 확인
      expect(res.status).toBe(400);
      expect(await res.json()).toMatchObject({
        code: 'VALIDATION',
        fields: { amount: 'VALIDATION' },
      });
    });

    it('깨진 JSON은 400 VALIDATION이다', async () => {
      // 준비
      fakeTurnstile(true);

      // 실행
      const res = await post('{"roomId": ');

      // 확인
      expect(res.status).toBe(400);
      expect(await res.json()).toMatchObject({ code: 'VALIDATION' });
    });

    it('이메일 형식이 틀리면 fields에 email이 있다', async () => {
      // 준비
      fakeTurnstile(true);
      const room = await newRoom();

      // 실행
      const res = await post(body(room.id, { email: 'not-an-email' }));

      // 확인
      expect(await res.json()).toMatchObject({ fields: { email: 'VALIDATION' } });
    });

    it('실패 응답은 Problem Details 형식에 code와 requestId가 있다', async () => {
      // 준비
      fakeTurnstile(false);
      const room = await newRoom();

      // 실행
      const res = await post(body(room.id));

      // 확인
      expect(res.headers.get('Content-Type')).toContain('application/problem+json');
      const problem = problemDetailsSchema.parse(await res.json());
      expect(problem.requestId).not.toBe('');
    });
  });
});
