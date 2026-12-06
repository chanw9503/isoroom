import { fixedClock } from '@shared/time/kst';
import { getDb } from '@worker/db/client';
import { confirmBooking, createQuickBooking } from '@worker/services/admin-booking';
import { approveInquiry, createInquiry, rejectInquiry } from '@worker/services/inquiry';
import { env } from 'cloudflare:workers';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { insertBooking, insertInquiry, insertRoom, insertStudio } from '../../support/builders';

const clock = fixedClock('2026-12-06 13:00');

/** 장부가 알 수 없는 이유로 저장에 실패하는 상황 (예: D1 장애) */
function failBatches(db: ReturnType<typeof getDb>) {
  vi.spyOn(db, 'batch').mockRejectedValue(new Error('D1_ERROR: storage unavailable'));
}

describe('장부 저장이 알 수 없는 이유로 실패하면', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('입금 확인은 INTERNAL이다', async () => {
    // 준비
    const db = getDb(env);
    const studio = await insertStudio(db);
    const room = await insertRoom(db, { studioId: studio.id });
    const saved = await insertBooking(db, { studioId: studio.id, roomId: room.id });
    failBatches(db);

    // 실행 · 확인
    await expect(
      confirmBooking(db, clock, {
        studioId: studio.id,
        bookingId: saved.id,
        ownerEmail: 'o@example.com',
      }),
    ).rejects.toMatchObject({ code: 'INTERNAL' });
  });

  it('문의 거절은 INTERNAL이다', async () => {
    // 준비
    const db = getDb(env);
    const studio = await insertStudio(db);
    const hall = await insertRoom(db, {
      studioId: studio.id,
      kind: 'hall',
      bookingMode: 'inquiry',
    });
    const inquiry = await insertInquiry(db, { studioId: studio.id, roomId: hall.id });
    failBatches(db);

    // 실행 · 확인
    await expect(
      rejectInquiry(db, clock, {
        studioId: studio.id,
        inquiryId: inquiry.id,
        ownerEmail: 'o@example.com',
        reason: '마감',
      }),
    ).rejects.toMatchObject({ code: 'INTERNAL' });
  });

  it('문의 접수는 INTERNAL이다', async () => {
    // 준비
    const db = getDb(env);
    const studio = await insertStudio(db);
    const hall = await insertRoom(db, {
      studioId: studio.id,
      kind: 'hall',
      bookingMode: 'inquiry',
    });
    failBatches(db);

    // 실행 · 확인
    await expect(
      createInquiry(
        db,
        clock,
        {
          roomId: hall.id,
          date: '2026-12-10',
          hours: [14, 15],
          purpose: '리허설',
          headcount: 10,
          name: '홍길동',
          phone: '010-3333-9999',
          email: 'g@example.com',
        },
        { studioId: studio.id, idempotencyKey: crypto.randomUUID() },
      ),
    ).rejects.toMatchObject({ code: 'INTERNAL' });
  });

  it('빠른 입력은 INTERNAL이다', async () => {
    // 준비
    const db = getDb(env);
    const studio = await insertStudio(db);
    const room = await insertRoom(db, { studioId: studio.id });
    failBatches(db);

    // 실행 · 확인
    await expect(
      createQuickBooking(
        db,
        clock,
        { roomId: room.id, date: '2026-12-07', hours: [14], source: 'phone' },
        { studioId: studio.id, ownerEmail: 'o@example.com' },
      ),
    ).rejects.toMatchObject({ code: 'INTERNAL' });
  });

  it('문의 승인은 INTERNAL이다', async () => {
    // 준비
    const db = getDb(env);
    const studio = await insertStudio(db);
    const hall = await insertRoom(db, {
      studioId: studio.id,
      kind: 'hall',
      bookingMode: 'inquiry',
    });
    const inquiry = await insertInquiry(db, { studioId: studio.id, roomId: hall.id });
    failBatches(db);

    // 실행 · 확인
    await expect(
      approveInquiry(db, clock, {
        studioId: studio.id,
        inquiryId: inquiry.id,
        ownerEmail: 'o@example.com',
        tokenSecret: env.BOOKING_TOKEN_SECRET,
        date: '2026-12-07',
        hours: [14, 15],
        amount: 1,
      }),
    ).rejects.toMatchObject({ code: 'INTERNAL' });
  });
});
