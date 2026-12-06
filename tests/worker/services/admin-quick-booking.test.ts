import { addDays, fixedClock, todayOf } from '@shared/time/kst';
import { getDb } from '@worker/db/client';
import { bookingEvents, bookings, messages, slots } from '@worker/db/schema';
import { createQuickBooking, type QuickBookingInput } from '@worker/services/admin-booking';
import { createBooking } from '@worker/services/booking';
import { env } from 'cloudflare:workers';
import { eq } from 'drizzle-orm';
import { describe, expect, it } from 'vitest';

import { insertBooking, insertRoom, insertStudio } from '../../support/builders';

// 2026-12-06 13:00 (한국 시간)
const clock = fixedClock('2026-12-06 13:00');
const DATE = '2026-12-07';
const OWNER = 'owner@example.com';

async function setup(
  over: { bookingMode?: 'instant' | 'inquiry'; kind?: 'practice' | 'hall' } = {},
) {
  const db = getDb(env);
  const studio = await insertStudio(db);
  const room = await insertRoom(db, { studioId: studio.id, hourlyRate: 8000, ...over });
  return { db, studio, room };
}

function quick(roomId: string, over: Partial<QuickBookingInput> = {}): QuickBookingInput {
  return { roomId, date: DATE, hours: [14, 15], source: 'phone', name: '전화손님', ...over };
}

const ctx = (studioId: string) => ({ studioId, ownerEmail: OWNER });

describe('빠른 예약 입력', () => {
  it('빈 칸이면 바로 확정 예약이 생기고, 상태 기록은 남지만 메일 기록은 없다', async () => {
    // 준비
    const { db, studio, room } = await setup();

    // 실행
    const result = await createQuickBooking(
      db,
      clock,
      quick(room.id, { memo: '네이버 예약 #123' }),
      ctx(studio.id),
    );

    // 확인
    expect(result).toMatchObject({
      status: 'confirmed',
      source: 'phone',
      customerName: '전화손님',
      amount: 16000,
      depositDeadlineAt: null,
      memo: '네이버 예약 #123',
    });
    expect(result.code).toMatch(/^\d{8}$/);
    expect(await db.select().from(slots).where(eq(slots.bookingId, result.id))).toHaveLength(2);
    expect(
      await db.select().from(bookingEvents).where(eq(bookingEvents.bookingId, result.id)),
    ).toEqual([
      expect.objectContaining({
        fromStatus: null,
        toStatus: 'confirmed',
        actor: 'owner',
        actorEmail: OWNER,
      }),
    ]);
    expect(await db.select().from(messages).where(eq(messages.bookingId, result.id))).toEqual([]);
  });

  it('웹 손님이 입금 대기 중인 칸에 넣으면 SLOT_TAKEN이다', async () => {
    // 준비
    const { db, studio, room } = await setup();
    await insertBooking(db, { studioId: studio.id, roomId: room.id, date: DATE, hours: [15] });

    // 실행 · 확인
    await expect(
      createQuickBooking(db, clock, quick(room.id), ctx(studio.id)),
    ).rejects.toMatchObject({
      code: 'SLOT_TAKEN',
    });
    expect(
      (await db.select().from(bookings).where(eq(bookings.roomId, room.id))).map((b) => b.source),
    ).toEqual(['web']);
  });

  it('기한 지난 웹 입금 대기의 칸이면 옛 예약을 만료시키고(만료 메일 기록) 저장한다', async () => {
    // 준비: 옛 예약 기한은 15:00. 16:00에 빠른 입력
    const { db, studio, room } = await setup();
    const old = await insertBooking(db, {
      studioId: studio.id,
      roomId: room.id,
      date: DATE,
      hours: [14],
    });
    const later = fixedClock('2026-12-06 16:00');

    // 실행
    const result = await createQuickBooking(db, later, quick(room.id), ctx(studio.id));

    // 확인
    expect(result.status).toBe('confirmed');
    const [oldRow] = await db.select().from(bookings).where(eq(bookings.id, old.id));
    expect(oldRow?.status).toBe('expired');
    const oldMails = await db.select().from(messages).where(eq(messages.bookingId, old.id));
    expect(oldMails.map((m) => m.kind)).toEqual(['booking_expired']);
    const taken = await db.select().from(slots).where(eq(slots.roomId, room.id));
    expect(taken.map((s) => s.bookingId)).toEqual([result.id, result.id]);
  });

  it('같은 칸에 웹 신청과 빠른 입력이 동시에 오면 하나만 성공한다', async () => {
    // 준비
    const { db, studio, room } = await setup();

    // 실행
    const results = await Promise.allSettled([
      createBooking(
        db,
        clock,
        {
          roomId: room.id,
          date: DATE,
          hours: [15],
          name: '웹손님',
          phone: '010-6666-0001',
          email: 'w@example.com',
          headcount: 1,
        },
        {
          studioId: studio.id,
          idempotencyKey: crypto.randomUUID(),
          tokenSecret: env.BOOKING_TOKEN_SECRET,
        },
      ),
      createQuickBooking(db, clock, quick(room.id, { hours: [15] }), ctx(studio.id)),
    ]);

    // 확인
    expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
    expect(results.filter((r) => r.status === 'rejected')).toEqual([
      expect.objectContaining({ reason: expect.objectContaining({ code: 'SLOT_TAKEN' }) }),
    ]);
    expect(await db.select().from(slots).where(eq(slots.roomId, room.id))).toHaveLength(1);
  });

  it('웹 마감(1시간 전)과 14일 제한은 적용하지 않는다', async () => {
    // 준비: 오늘 13시 칸(이미 시작), 20일 뒤
    const { db, studio, room } = await setup();
    const today = todayOf(clock);

    // 실행 · 확인
    await expect(
      createQuickBooking(db, clock, quick(room.id, { date: today, hours: [13] }), ctx(studio.id)),
    ).resolves.toMatchObject({ status: 'confirmed' });
    await expect(
      createQuickBooking(
        db,
        clock,
        quick(room.id, { date: addDays(today, 20), hours: [10] }),
        ctx(studio.id),
      ),
    ).resolves.toMatchObject({ status: 'confirmed' });
  });

  it.each([
    ['영업시간 밖(22시)', [21, 22]],
    ['이어지지 않은 시간', [14, 16]],
  ])('%s은 VALIDATION이다', async (_label, hours) => {
    // 준비
    const { db, studio, room } = await setup();

    // 실행 · 확인
    await expect(
      createQuickBooking(db, clock, quick(room.id, { hours }), ctx(studio.id)),
    ).rejects.toMatchObject({
      code: 'VALIDATION',
    });
  });

  it('없는 날짜는 VALIDATION이다', async () => {
    // 준비
    const { db, studio, room } = await setup();

    // 실행 · 확인
    await expect(
      createQuickBooking(db, clock, quick(room.id, { date: '2026-02-30' }), ctx(studio.id)),
    ).rejects.toMatchObject({ code: 'VALIDATION' });
  });

  it('아트홀은 최소 2시간이고, 끝난 뒤 정리 칸을 함께 잡는다', async () => {
    // 준비
    const { db, studio, room } = await setup({ bookingMode: 'inquiry', kind: 'hall' });

    // 실행 · 확인
    await expect(
      createQuickBooking(db, clock, quick(room.id, { hours: [14] }), ctx(studio.id)),
    ).rejects.toMatchObject({ code: 'VALIDATION' });
    const ok = await createQuickBooking(
      db,
      clock,
      quick(room.id, { hours: [14, 15] }),
      ctx(studio.id),
    );
    const taken = await db.select().from(slots).where(eq(slots.bookingId, ok.id));
    expect(taken.map((s) => [s.hour, s.isCleanup])).toEqual([
      [14, false],
      [15, false],
      [16, true],
    ]);
  });

  it('다른 업체의 방이면 NOT_FOUND다', async () => {
    // 준비
    const { db, room } = await setup();
    const other = await insertStudio(db);

    // 실행 · 확인
    await expect(
      createQuickBooking(db, clock, quick(room.id), ctx(other.id)),
    ).rejects.toMatchObject({ code: 'NOT_FOUND' });
  });
});
