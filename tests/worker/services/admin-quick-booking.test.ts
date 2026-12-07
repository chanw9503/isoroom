import { addDays, fixedClock, minutes, slotStartAt, todayOf } from '@shared/time/kst';
import { getDb } from '@worker/db/client';
import { bookingEvents, bookings, messages, slots } from '@worker/db/schema';
import { expirePendingBookings } from '@worker/jobs/expire-pending-bookings';
import {
  confirmBooking,
  createQuickBooking,
  type QuickBookingInput,
} from '@worker/services/admin-booking';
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

describe('빠른 입력 "입금 대기로 저장"', () => {
  const pending = (roomId: string, over: Partial<QuickBookingInput> = {}) =>
    quick(roomId, { status: 'pending_payment', name: '홍길동님', phone: '010-2345-1234', ...over });

  it('상태를 주지 않으면 지금처럼 확정으로 저장된다', async () => {
    // 준비
    const { db, studio, room } = await setup();

    // 실행
    const result = await createQuickBooking(db, clock, quick(room.id), ctx(studio.id));

    // 확인
    expect(result).toMatchObject({ status: 'confirmed', depositDeadlineAt: null, payerName: null });
  });

  it('입금 대기로 저장하면 기한은 지금 + 120분, 입금자명은 이름 3자 + 번호 4자리이고, 상태 기록에 사장님이 남는다', async () => {
    // 준비
    const { db, studio, room } = await setup();

    // 실행
    const result = await createQuickBooking(db, clock, pending(room.id), ctx(studio.id));

    // 확인
    expect(result).toMatchObject({
      status: 'pending_payment',
      depositDeadlineAt: clock.now() + minutes(120),
      payerName: `홍길동${result.code.slice(-4)}`,
      amount: 16000,
    });
    expect(
      await db.select().from(bookingEvents).where(eq(bookingEvents.bookingId, result.id)),
    ).toEqual([
      expect.objectContaining({
        fromStatus: null,
        toStatus: 'pending_payment',
        actor: 'owner',
        actorEmail: OWNER,
      }),
    ]);
    expect(await db.select().from(messages).where(eq(messages.bookingId, result.id))).toEqual([]);
  });

  it('시작이 가까우면 기한은 시작 30분 전이다 (손님 신청과 같은 규칙)', async () => {
    // 준비: 지금 13:00, 14시 시작이면 기한 13:30
    const { db, studio, room } = await setup();
    const today = todayOf(clock);

    // 실행
    const result = await createQuickBooking(
      db,
      clock,
      pending(room.id, { date: today, hours: [14] }),
      ctx(studio.id),
    );

    // 확인
    expect(result.depositDeadlineAt).toBe(slotStartAt(today, 14) - minutes(30));
  });

  it('시작 30분 전이 이미 지났으면 입금 대기로는 BOOKING_CLOSED이다 (확정은 그대로 된다)', async () => {
    // 준비: 지금 13:00, 13시 시작
    const { db, studio, room } = await setup();
    const today = todayOf(clock);

    // 실행 · 확인
    await expect(
      createQuickBooking(db, clock, pending(room.id, { date: today, hours: [13] }), ctx(studio.id)),
    ).rejects.toMatchObject({ code: 'BOOKING_CLOSED' });
    await expect(
      createQuickBooking(db, clock, quick(room.id, { date: today, hours: [13] }), ctx(studio.id)),
    ).resolves.toMatchObject({ status: 'confirmed' });
  });

  it('이름 없이 입금 대기로 저장하면 VALIDATION이다 (입금자명을 만들 수 없다)', async () => {
    // 준비
    const { db, studio, room } = await setup();

    // 실행 · 확인
    await expect(
      createQuickBooking(db, clock, pending(room.id, { name: undefined }), ctx(studio.id)),
    ).rejects.toMatchObject({ code: 'VALIDATION', fields: { name: 'VALIDATION' } });
  });

  it('연락처가 없거나 틀리면 입금 대기로는 VALIDATION이다 (입금 대기는 연락처가 꼭 있다)', async () => {
    // 준비
    const { db, studio, room } = await setup();

    // 실행 · 확인
    await expect(
      createQuickBooking(db, clock, pending(room.id, { phone: undefined }), ctx(studio.id)),
    ).rejects.toMatchObject({ code: 'VALIDATION', fields: { phone: 'VALIDATION' } });
    await expect(
      createQuickBooking(db, clock, pending(room.id, { phone: '123' }), ctx(studio.id)),
    ).rejects.toMatchObject({ code: 'VALIDATION', fields: { phone: 'VALIDATION' } });
  });

  it('연락처는 정리해서 저장하고, 같은 번호의 입금 대기가 이미 있으면 PENDING_LIMIT이다 (웹 신청과 같은 규칙)', async () => {
    // 준비
    const { db, studio, room } = await setup();
    const first = await createQuickBooking(db, clock, pending(room.id), ctx(studio.id));

    // 실행 · 확인
    expect(first.phone).toBe('01023451234');
    await expect(
      createQuickBooking(
        db,
        clock,
        pending(room.id, { hours: [17], phone: '+82 10 2345 1234' }),
        ctx(studio.id),
      ),
    ).rejects.toMatchObject({ code: 'PENDING_LIMIT' });
  });

  it('같은 번호의 기한 지난 입금 대기가 남아 있으면 그것을 만료시키고 저장한다 (정기 작업 전에도)', async () => {
    // 준비: 다른 방·시간의 웹 입금 대기(기한 15:00), 같은 번호. 16:00에 빠른 입력
    const { db, studio, room } = await setup();
    const other = await insertRoom(db, { studioId: studio.id, hourlyRate: 8000 });
    const old = await insertBooking(db, {
      studioId: studio.id,
      roomId: other.id,
      date: DATE,
      hours: [18],
      phoneNormalized: '01023451234',
    });
    const later = fixedClock('2026-12-06 16:00');

    // 실행
    const result = await createQuickBooking(db, later, pending(room.id), ctx(studio.id));

    // 확인
    expect(result.status).toBe('pending_payment');
    const [oldRow] = await db.select().from(bookings).where(eq(bookings.id, old.id));
    expect(oldRow?.status).toBe('expired');
  });

  it('같은 번호로 입금 대기 빠른 입력이 동시에 두 번 오면 하나만 저장된다 (010… = +82…)', async () => {
    // 준비
    const { db, studio, room } = await setup();

    // 실행
    const results = await Promise.allSettled([
      createQuickBooking(db, clock, pending(room.id, { hours: [14] }), ctx(studio.id)),
      createQuickBooking(
        db,
        clock,
        pending(room.id, { hours: [17], phone: '+82 10-2345-1234' }),
        ctx(studio.id),
      ),
    ]);

    // 확인
    expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
    expect(results.filter((r) => r.status === 'rejected')).toEqual([
      expect.objectContaining({ reason: expect.objectContaining({ code: 'PENDING_LIMIT' }) }),
    ]);
  });

  it('같은 칸에 웹 신청과 입금 대기 빠른 입력이 동시에 오면 하나만 성공한다', async () => {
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
          phone: '010-6666-0002',
          email: 'w2@example.com',
          headcount: 1,
        },
        {
          studioId: studio.id,
          idempotencyKey: crypto.randomUUID(),
          tokenSecret: env.BOOKING_TOKEN_SECRET,
        },
      ),
      createQuickBooking(db, clock, pending(room.id, { hours: [15] }), ctx(studio.id)),
    ]);

    // 확인
    expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
    expect(results.filter((r) => r.status === 'rejected')).toEqual([
      expect.objectContaining({ reason: expect.objectContaining({ code: 'SLOT_TAKEN' }) }),
    ]);
  });

  it('기한이 딱 지금이면 BOOKING_CLOSED이고, 1분이라도 남으면 저장된다', async () => {
    // 준비: 14시 시작이면 기한은 13:30
    const { db, studio, room } = await setup();
    const today = todayOf(clock);

    // 실행 · 확인
    await expect(
      createQuickBooking(
        db,
        fixedClock('2026-12-06 13:30'),
        pending(room.id, { date: today, hours: [14] }),
        ctx(studio.id),
      ),
    ).rejects.toMatchObject({ code: 'BOOKING_CLOSED' });
    await expect(
      createQuickBooking(
        db,
        fixedClock('2026-12-06 13:29'),
        pending(room.id, { date: today, hours: [14] }),
        ctx(studio.id),
      ),
    ).resolves.toMatchObject({ status: 'pending_payment' });
  });

  it('입금 대기로 저장해도 같은 시간이 두 번 팔리지 않는다 (SLOT_TAKEN)', async () => {
    // 준비
    const { db, studio, room } = await setup();
    await createQuickBooking(db, clock, pending(room.id), ctx(studio.id));

    // 실행 · 확인
    await expect(
      createQuickBooking(
        db,
        clock,
        // 다른 손님(번호): 같은 번호면 PENDING_LIMIT가 먼저다
        pending(room.id, { hours: [15], phone: '010-1111-2222' }),
        ctx(studio.id),
      ),
    ).rejects.toMatchObject({ code: 'SLOT_TAKEN' });
  });

  it('입금 대기 빠른 예약은 입금 확인으로 확정된다', async () => {
    // 준비
    const { db, studio, room } = await setup();
    const created = await createQuickBooking(db, clock, pending(room.id), ctx(studio.id));

    // 실행
    const confirmed = await confirmBooking(db, clock, {
      studioId: studio.id,
      bookingId: created.id,
      ownerEmail: OWNER,
    });

    // 확인
    expect(confirmed.status).toBe('confirmed');
  });

  it('기한이 지나면 정기 작업이 만료시키고 그 칸은 다시 비어 있다', async () => {
    // 준비
    const { db, studio, room } = await setup();
    const created = await createQuickBooking(db, clock, pending(room.id), ctx(studio.id));
    const after = fixedClock('2026-12-06 15:01');

    // 실행
    const { expired } = await expirePendingBookings(db, after, studio.id);

    // 확인
    expect(expired).toBe(1);
    expect(await db.select().from(slots).where(eq(slots.bookingId, created.id))).toEqual([]);
    await expect(
      createQuickBooking(db, after, quick(room.id), ctx(studio.id)),
    ).resolves.toMatchObject({ status: 'confirmed' });
  });
});
