import { addDays, fixedClock, systemClock, todayOf } from '@shared/time/kst';
import { app } from '@worker/app';
import { getDb } from '@worker/db/client';
import { inquiries, messages, slots } from '@worker/db/schema';
import { createInquiry, type CreateInquiryInput } from '@worker/services/inquiry';
import { env } from 'cloudflare:workers';
import { eq } from 'drizzle-orm';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { insertRoom, insertStudio } from '../../support/builders';
import { ORIGIN, signIn } from '../../support/auth';

const clock = fixedClock('2026-12-06 13:00');

async function setup(mode: 'inquiry' | 'instant' = 'inquiry') {
  const db = getDb(env);
  const studio = await insertStudio(db);
  const room = await insertRoom(db, {
    studioId: studio.id,
    kind: mode === 'inquiry' ? 'hall' : 'practice',
    bookingMode: mode,
  });
  return { db, studio, room };
}

/** 문의 한 번마다 새 중복 방지 키 */
const ctx = (studioId: string, idempotencyKey: string = crypto.randomUUID()) => ({
  studioId,
  idempotencyKey,
});

function input(roomId: string, over: Partial<CreateInquiryInput> = {}): CreateInquiryInput {
  return {
    roomId,
    date: '2026-12-10',
    hours: [14, 15, 16],
    purpose: '리허설',
    headcount: 20,
    equipmentNote: '보면대 10개',
    name: '홍길동',
    phone: '010-3333-0001',
    email: 'guest@example.com',
    ...over,
  };
}

describe('아트홀 문의 접수', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('open 문의 1건과 대기 메일 2건이 생기고, 시간칸은 잡지 않는다', async () => {
    // 준비
    const { db, studio, room } = await setup();

    // 실행
    const { inquiryId } = await createInquiry(db, clock, input(room.id), ctx(studio.id));

    // 확인
    const [row] = await db.select().from(inquiries).where(eq(inquiries.id, inquiryId));
    expect(row).toMatchObject({
      roomId: room.id,
      desiredDate: '2026-12-10',
      desiredStartHour: 14,
      desiredEndHour: 17,
      status: 'open',
      phoneNormalized: '01033330001',
    });
    const mails = await db.select().from(messages).where(eq(messages.inquiryId, inquiryId));
    expect(mails.map((m) => [m.recipientRole, m.kind, m.status]).sort()).toEqual([
      ['guest', 'inquiry_received', 'queued'],
      ['owner', 'owner_new_inquiry', 'queued'],
    ]);
    expect(await db.select().from(slots).where(eq(slots.roomId, room.id))).toEqual([]);
  });

  it('같은 중복 방지 키로 다시 보내면 문의·메일이 늘지 않고 처음 문의를 돌려준다', async () => {
    // 준비
    const { db, studio, room } = await setup();
    const key = crypto.randomUUID();
    const body = input(room.id);

    // 실행
    const first = await createInquiry(db, clock, body, ctx(studio.id, key));
    const again = await createInquiry(db, clock, body, ctx(studio.id, key));

    // 확인
    expect(first.replayed).toBe(false);
    expect(again).toEqual({ inquiryId: first.inquiryId, replayed: true });
    expect(await db.select().from(inquiries).where(eq(inquiries.roomId, room.id))).toHaveLength(1);
    expect(
      await db.select().from(messages).where(eq(messages.inquiryId, first.inquiryId)),
    ).toHaveLength(2);
  });

  it('같은 키로 다른 내용을 보내면 IDEMPOTENCY_MISMATCH다', async () => {
    // 준비
    const { db, studio, room } = await setup();
    const key = crypto.randomUUID();
    await createInquiry(db, clock, input(room.id), ctx(studio.id, key));

    // 실행 · 확인
    await expect(
      createInquiry(db, clock, input(room.id, { headcount: 30 }), ctx(studio.id, key)),
    ).rejects.toMatchObject({ code: 'IDEMPOTENCY_MISMATCH' });
  });

  it('같은 키의 문의가 동시에 두 번 오면 문의는 하나만 생긴다', async () => {
    // 준비
    const { db, studio, room } = await setup();
    const key = crypto.randomUUID();
    const body = input(room.id);

    // 실행
    const results = await Promise.all([
      createInquiry(db, clock, body, ctx(studio.id, key)),
      createInquiry(db, clock, body, ctx(studio.id, key)),
    ]);

    // 확인
    expect(new Set(results.map((r) => r.inquiryId)).size).toBe(1);
    expect(await db.select().from(inquiries).where(eq(inquiries.roomId, room.id))).toHaveLength(1);
  });

  it('연습실(바로 예약 방식)로 문의하면 VALIDATION이다', async () => {
    // 준비
    const { db, studio, room } = await setup('instant');

    // 실행
    const result = createInquiry(db, clock, input(room.id), ctx(studio.id));

    // 확인
    await expect(result).rejects.toMatchObject({ code: 'VALIDATION' });
  });

  it('아트홀은 최소 2시간이다 (1시간이면 VALIDATION)', async () => {
    // 준비
    const { db, studio, room } = await setup();

    // 실행
    const result = createInquiry(db, clock, input(room.id, { hours: [14] }), ctx(studio.id));

    // 확인
    await expect(result).rejects.toMatchObject({ code: 'VALIDATION' });
  });

  it('오늘 포함 14일 밖의 날짜는 BOOKING_CLOSED다', async () => {
    // 준비
    const { db, studio, room } = await setup();

    // 실행
    const result = createInquiry(db, clock, input(room.id, { date: '2026-12-20' }), ctx(studio.id));

    // 확인
    await expect(result).rejects.toMatchObject({ code: 'BOOKING_CLOSED' });
  });

  it('휴대폰 번호가 아니면 VALIDATION이고 fields에 phone이 있다', async () => {
    // 준비
    const { db, studio, room } = await setup();

    // 실행
    const result = createInquiry(db, clock, input(room.id, { phone: '1234' }), ctx(studio.id));

    // 확인
    await expect(result).rejects.toMatchObject({ fields: { phone: 'VALIDATION' } });
  });

  describe('API', () => {
    it('봇 검사에 실패하면 403 BOT_CHECK_FAILED이고 문의가 생기지 않는다', async () => {
      // 준비
      const db = getDb(env);
      await insertStudio(db, { id: env.STUDIO_ID });
      const room = await insertRoom(db, {
        studioId: env.STUDIO_ID,
        id: `${env.STUDIO_ID}_hall`,
        kind: 'hall',
        bookingMode: 'inquiry',
      });
      // 문의는 로그인한 손님만 보낸다 (ADR 38)
      const cookie = await signIn();
      vi.spyOn(globalThis, 'fetch').mockResolvedValue(Response.json({ success: false }));
      const date = addDays(todayOf(systemClock), 2);

      // 실행
      const res = await app.request(
        '/api/inquiries',
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Idempotency-Key': crypto.randomUUID(),
            Cookie: cookie,
            Origin: ORIGIN,
          },
          body: JSON.stringify({
            ...input(room.id, { date }),
            turnstileToken: 'XXXX.DUMMY.TOKEN.XXXX',
          }),
        },
        env,
      );

      // 확인
      expect(res.status).toBe(403);
      expect(await res.json()).toMatchObject({ code: 'BOT_CHECK_FAILED' });
      expect(await db.select().from(inquiries).where(eq(inquiries.roomId, room.id))).toEqual([]);
    });
  });
});
