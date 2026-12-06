import { addDays, fixedClock, systemClock, todayOf } from '@shared/time/kst';
import { app } from '@worker/app';
import { getDb } from '@worker/db/client';
import { inquiries, messages, slots } from '@worker/db/schema';
import { createInquiry, type CreateInquiryInput } from '@worker/services/inquiry';
import { env } from 'cloudflare:workers';
import { eq } from 'drizzle-orm';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { insertRoom, insertStudio } from '../../support/builders';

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
    const { inquiryId } = await createInquiry(db, clock, input(room.id), { studioId: studio.id });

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

  it('연습실(바로 예약 방식)로 문의하면 VALIDATION이다', async () => {
    // 준비
    const { db, studio, room } = await setup('instant');

    // 실행
    const result = createInquiry(db, clock, input(room.id), { studioId: studio.id });

    // 확인
    await expect(result).rejects.toMatchObject({ code: 'VALIDATION' });
  });

  it('아트홀은 최소 2시간이다 (1시간이면 VALIDATION)', async () => {
    // 준비
    const { db, studio, room } = await setup();

    // 실행
    const result = createInquiry(db, clock, input(room.id, { hours: [14] }), {
      studioId: studio.id,
    });

    // 확인
    await expect(result).rejects.toMatchObject({ code: 'VALIDATION' });
  });

  it('오늘 포함 14일 밖의 날짜는 BOOKING_CLOSED다', async () => {
    // 준비
    const { db, studio, room } = await setup();

    // 실행
    const result = createInquiry(db, clock, input(room.id, { date: '2026-12-20' }), {
      studioId: studio.id,
    });

    // 확인
    await expect(result).rejects.toMatchObject({ code: 'BOOKING_CLOSED' });
  });

  it('휴대폰 번호가 아니면 VALIDATION이고 fields에 phone이 있다', async () => {
    // 준비
    const { db, studio, room } = await setup();

    // 실행
    const result = createInquiry(db, clock, input(room.id, { phone: '1234' }), {
      studioId: studio.id,
    });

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
      vi.spyOn(globalThis, 'fetch').mockResolvedValue(Response.json({ success: false }));
      const date = addDays(todayOf(systemClock), 2);

      // 실행
      const res = await app.request(
        '/api/inquiries',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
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
