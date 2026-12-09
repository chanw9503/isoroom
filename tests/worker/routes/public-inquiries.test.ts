import { addDays, systemClock, todayOf } from '@shared/time/kst';
import { app } from '@worker/app';
import { getDb } from '@worker/db/client';
import { inquiries, users } from '@worker/db/schema';
import { env } from 'cloudflare:workers';
import { eq } from 'drizzle-orm';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';

import { newEmail, ORIGIN, signIn } from '../../support/auth';
import { insertRoom, insertStudio } from '../../support/builders';

const HALL = `${env.STUDIO_ID}_hall-route`;
/** 로그인한 손님의 쿠키 (문의는 로그인 필수, ADR 38) */
let cookie = '';
let customerEmail = '';

function body(over: Record<string, unknown> = {}) {
  return {
    roomId: HALL,
    date: addDays(todayOf(systemClock), 3),
    hours: [14, 15],
    purpose: '리허설',
    headcount: 10,
    name: '홍길동',
    phone: '010-3333-7777',
    email: 'g@example.com',
    turnstileToken: 'XXXX.DUMMY.TOKEN.XXXX',
    ...over,
  };
}

function post(payload: unknown, headers: Record<string, string> = {}) {
  return app.request(
    '/api/inquiries',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Origin: ORIGIN, Cookie: cookie, ...headers },
      body: typeof payload === 'string' ? payload : JSON.stringify(payload),
    },
    env,
  );
}

describe('POST /api/inquiries', () => {
  beforeAll(async () => {
    const db = getDb(env);
    await insertStudio(db, { id: env.STUDIO_ID });
    await insertRoom(db, {
      studioId: env.STUDIO_ID,
      id: HALL,
      kind: 'hall',
      bookingMode: 'inquiry',
    });
    customerEmail = newEmail('asker');
    cookie = await signIn(customerEmail);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('로그인 쿠키 없이 아트홀 문의를 보내면 401 UNAUTHENTICATED', async () => {
    // 준비
    vi.spyOn(globalThis, 'fetch').mockImplementation(async () => Response.json({ success: true }));

    // 실행
    const res = await post(body(), { 'Idempotency-Key': crypto.randomUUID(), Cookie: '' });

    // 확인
    expect(res.status).toBe(401);
    expect(((await res.json()) as { code: string }).code).toBe('UNAUTHENTICATED');
  });

  it('로그인한 손님의 문의는 customer_id가 그 손님으로 저장된다', async () => {
    // 준비
    vi.spyOn(globalThis, 'fetch').mockImplementation(async () => Response.json({ success: true }));
    const [customer] = await getDb(env).select().from(users).where(eq(users.email, customerEmail));

    // 실행
    const res = await post(body({ phone: '010-3333-9911' }), {
      'Idempotency-Key': crypto.randomUUID(),
    });

    // 확인
    expect(res.status).toBe(201);
    const { inquiryId } = (await res.json()) as { inquiryId: string };
    const [saved] = await getDb(env).select().from(inquiries).where(eq(inquiries.id, inquiryId));
    expect(saved?.customerId).toBe(customer?.id);
  });

  it('처음 보내면 201, 같은 키로 다시 보내면 200과 같은 문의 번호다', async () => {
    // 준비
    vi.spyOn(globalThis, 'fetch').mockImplementation(async () => Response.json({ success: true }));
    const key = crypto.randomUUID();

    // 실행
    const first = await post(body(), { 'Idempotency-Key': key });
    const again = await post(body(), { 'Idempotency-Key': key });

    // 확인
    expect(first.status).toBe(201);
    expect(again.status).toBe(200);
    const { inquiryId } = (await first.json()) as { inquiryId: string };
    expect(await again.json()).toEqual({ inquiryId });
    expect(
      await getDb(env).select().from(inquiries).where(eq(inquiries.id, inquiryId)),
    ).toHaveLength(1);
  });

  it('중복 방지 키가 없거나 모양이 틀리면 400 VALIDATION이다', async () => {
    // 실행
    const missing = await post(body());
    const wrong = await post(body(), { 'Idempotency-Key': 'not-a-uuid' });

    // 확인
    expect(missing.status).toBe(400);
    expect(await missing.json()).toMatchObject({
      code: 'VALIDATION',
      fields: { idempotencyKey: 'VALIDATION' },
    });
    expect(wrong.status).toBe(400);
  });

  it('본문이 JSON이 아니면 400 VALIDATION이다', async () => {
    // 실행
    const res = await post('{broken', { 'Idempotency-Key': crypto.randomUUID() });

    // 확인
    expect(res.status).toBe(400);
    expect(await res.json()).toMatchObject({ code: 'VALIDATION' });
  });

  it('봇 검사에 중복 방지 키를 함께 넘긴다 (재시도에 같은 봇 검사 토큰을 쓸 수 있게)', async () => {
    // 준비
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockImplementation(async () => Response.json({ success: true }));
    const key = crypto.randomUUID();

    // 실행
    await post(body({ phone: '010-3333-7778' }), { 'Idempotency-Key': key });

    // 확인
    const sent = fetchSpy.mock.calls[0]?.[1]?.body as FormData;
    expect(sent.get('idempotency_key')).toBe(key);
  });
});
