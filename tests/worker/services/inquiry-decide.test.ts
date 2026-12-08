import { fixedClock, minutes } from '@shared/time/kst';
import { getDb } from '@worker/db/client';
import { bookingEvents, bookings, inquiries, messages, slots } from '@worker/db/schema';
import { createQuickBooking } from '@worker/services/admin-booking';
import { approveInquiry, rejectInquiry } from '@worker/services/inquiry';
import { env } from 'cloudflare:workers';
import { eq } from 'drizzle-orm';
import { describe, expect, it } from 'vitest';

import { insertBooking, insertInquiry, insertRoom, insertStudio } from '../../support/builders';

// 2026-12-06 13:00 (한국 시간)
const clock = fixedClock('2026-12-06 13:00');
const DATE = '2026-12-07';
const OWNER = 'owner@example.com';

async function setup() {
  const db = getDb(env);
  const studio = await insertStudio(db);
  const hall = await insertRoom(db, {
    studioId: studio.id,
    kind: 'hall',
    bookingMode: 'inquiry',
    hourlyRate: 50000,
  });
  const inquiry = await insertInquiry(db, { studioId: studio.id, roomId: hall.id });
  return { db, studio, hall, inquiry };
}

const approve = (
  studioId: string,
  inquiryId: string,
  over: { date?: string; hours?: number[]; amount?: number } = {},
) => ({
  studioId,
  inquiryId,
  ownerEmail: OWNER,
  tokenSecret: env.BOOKING_TOKEN_SECRET,
  date: DATE,
  hours: [14, 15],
  amount: 90000,
  ...over,
});

async function stateOf(inquiryId: string, roomId: string) {
  const db = getDb(env);
  const [inquiry] = await db.select().from(inquiries).where(eq(inquiries.id, inquiryId));
  return {
    inquiry,
    bookings: await db.select().from(bookings).where(eq(bookings.inquiryId, inquiryId)),
    slots: await db.select().from(slots).where(eq(slots.roomId, roomId)),
  };
}

describe('아트홀 문의 승인', () => {
  it('문의한 손님 계정이 승인으로 생긴 예약에도 이어진다', async () => {
    // 준비: 손님 계정 한 줄 (시각은 UTC 밀리초)
    const { db, studio, hall } = await setup();
    await env.DB.prepare(
      'INSERT INTO users (id, name, email, email_verified, created_at, updated_at) VALUES (?, ?, ?, 1, 0, 0)',
    )
      .bind('customer-approve', '', 'approve@example.com')
      .run();
    const inquiry = await insertInquiry(db, {
      studioId: studio.id,
      roomId: hall.id,
      customerId: 'customer-approve',
    });

    // 실행
    await approveInquiry(db, clock, approve(studio.id, inquiry.id));

    // 확인
    const after = await stateOf(inquiry.id, hall.id);
    expect(after.bookings[0]?.customerId).toBe('customer-approve');
  });

  it('승인하면 문의가 승인되고, 사장님이 정한 금액의 입금 대기 예약과 정리 칸이 잡히고, 입금 안내 메일이 기록된다', async () => {
    // 준비
    const { db, studio, hall, inquiry } = await setup();

    // 실행
    const booking = await approveInquiry(db, clock, approve(studio.id, inquiry.id));

    // 확인
    expect(booking).toMatchObject({
      status: 'pending_payment',
      amount: 90000,
      date: DATE,
      startHour: 14,
      endHour: 16,
      customerName: '홍길동',
      phone: inquiry.phoneNormalized,
      source: 'web',
    });
    expect(booking.payerName).toBe(`홍길동${booking.code.slice(-4)}`);
    const after = await stateOf(inquiry.id, hall.id);
    expect(after.inquiry).toMatchObject({
      status: 'approved',
      decidedByEmail: OWNER,
      decidedAt: clock.now(),
    });
    expect(after.bookings).toHaveLength(1);
    expect(after.bookings[0]?.tokenHash).toMatch(/^[0-9a-f]{64}$/);
    expect(after.slots.map((s) => [s.hour, s.isCleanup])).toEqual([
      [14, false],
      [15, false],
      [16, true],
    ]);
    expect(
      await db.select().from(bookingEvents).where(eq(bookingEvents.bookingId, booking.id)),
    ).toEqual([
      expect.objectContaining({
        fromStatus: null,
        toStatus: 'pending_payment',
        actor: 'owner',
        actorEmail: OWNER,
      }),
    ]);
    expect(await db.select().from(messages).where(eq(messages.bookingId, booking.id))).toEqual([
      expect.objectContaining({
        kind: 'inquiry_approved',
        recipientRole: 'guest',
        recipient: 'guest@example.com',
      }),
    ]);
  });

  it('입금 기한은 승인 시각 + 2시간과 시작 30분 전 중 빠른 쪽이다', async () => {
    // 준비: 13:00 승인. 내일 14시는 승인+2시간(15:00)이, 오늘 15시는 시작 30분 전(14:30)이 빠르다
    const { db, studio, hall, inquiry } = await setup();
    const today = await insertInquiry(db, {
      studioId: studio.id,
      roomId: hall.id,
      desiredDate: '2026-12-06',
    });

    // 실행
    const tomorrow = await approveInquiry(db, clock, approve(studio.id, inquiry.id));
    const soon = await approveInquiry(
      db,
      clock,
      approve(studio.id, today.id, { date: '2026-12-06', hours: [15, 16] }),
    );

    // 확인
    expect(tomorrow.depositDeadlineAt).toBe(clock.now() + minutes(120));
    expect(soon.depositDeadlineAt).toBe(fixedClock('2026-12-06 14:30').now());
  });

  it('오늘 15시 시작을 61분 전(13:59)에 승인하면 되고, 입금 기한까지 31분이 남는다', async () => {
    // 준비
    const { db, studio, hall } = await setup();
    const inquiry = await insertInquiry(db, {
      studioId: studio.id,
      roomId: hall.id,
      desiredDate: '2026-12-06',
    });

    // 실행
    const result = approveInquiry(
      db,
      fixedClock('2026-12-06 13:59'),
      approve(studio.id, inquiry.id, { date: '2026-12-06', hours: [15, 16] }),
    );

    // 확인
    await expect(result).resolves.toMatchObject({
      status: 'pending_payment',
      depositDeadlineAt: fixedClock('2026-12-06 14:30').now(),
    });
  });

  it.each([
    ['60분 전', '2026-12-06 14:00'],
    ['59분 전', '2026-12-06 14:01'],
  ])(
    '오늘 15시 시작을 %s에 승인하면 BOOKING_CLOSED이고 문의는 접수 상태 그대로다',
    async (_label, at) => {
      // 준비
      const { db, studio, hall } = await setup();
      const inquiry = await insertInquiry(db, {
        studioId: studio.id,
        roomId: hall.id,
        desiredDate: '2026-12-06',
      });

      // 실행
      const result = approveInquiry(
        db,
        fixedClock(at),
        approve(studio.id, inquiry.id, { date: '2026-12-06', hours: [15, 16] }),
      );

      // 확인
      await expect(result).rejects.toMatchObject({ code: 'BOOKING_CLOSED' });
      expect((await stateOf(inquiry.id, hall.id)).inquiry?.status).toBe('open');
    },
  );

  it('정리 칸에 다른 예약이 있으면 SLOT_TAKEN이고 문의는 접수 상태 그대로, 예약은 생기지 않는다', async () => {
    // 준비: 16시(정리 칸)에 이미 확정 예약
    const { db, studio, hall, inquiry } = await setup();
    await insertBooking(db, {
      studioId: studio.id,
      roomId: hall.id,
      date: DATE,
      hours: [16],
      status: 'confirmed',
    });

    // 실행
    const result = approveInquiry(db, clock, approve(studio.id, inquiry.id));

    // 확인
    await expect(result).rejects.toMatchObject({ code: 'SLOT_TAKEN' });
    const after = await stateOf(inquiry.id, hall.id);
    expect(after.inquiry?.status).toBe('open');
    expect(after.bookings).toEqual([]);
    expect(after.slots.map((s) => s.hour)).toEqual([16]);
  });

  it('홀 14~16시를 승인한 뒤 16시 칸을 넣으면 SLOT_TAKEN이다 (정리 시간)', async () => {
    // 준비
    const { db, studio, hall, inquiry } = await setup();
    await approveInquiry(db, clock, approve(studio.id, inquiry.id));

    // 실행
    const result = createQuickBooking(
      db,
      clock,
      { roomId: hall.id, date: DATE, hours: [16, 17], source: 'phone' },
      { studioId: studio.id, ownerEmail: OWNER },
    );

    // 확인
    await expect(result).rejects.toMatchObject({ code: 'SLOT_TAKEN' });
  });

  it.each(['approved', 'rejected'] as const)(
    '이미 %s 문의를 승인하면 INVALID_STATE이고 예약·시간칸이 하나도 남지 않는다',
    async (status) => {
      // 준비
      const { db, studio, hall } = await setup();
      const inquiry = await insertInquiry(db, { studioId: studio.id, roomId: hall.id, status });

      // 실행
      const result = approveInquiry(db, clock, approve(studio.id, inquiry.id));

      // 확인
      await expect(result).rejects.toMatchObject({ code: 'INVALID_STATE' });
      const after = await stateOf(inquiry.id, hall.id);
      expect(after.inquiry?.status).toBe(status);
      expect(after.bookings).toEqual([]);
      expect(after.slots).toEqual([]);
    },
  );

  it('같은 문의에 승인이 동시에 두 번 오면 하나만 성공한다 (시간이 달라도)', async () => {
    // 준비
    const { db, studio, hall, inquiry } = await setup();

    // 실행
    const results = await Promise.allSettled([
      approveInquiry(db, clock, approve(studio.id, inquiry.id, { hours: [14, 15] })),
      approveInquiry(db, clock, approve(studio.id, inquiry.id, { hours: [18, 19] })),
    ]);

    // 확인
    expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
    expect(results.filter((r) => r.status === 'rejected')).toEqual([
      expect.objectContaining({ reason: expect.objectContaining({ code: 'INVALID_STATE' }) }),
    ]);
    const after = await stateOf(inquiry.id, hall.id);
    expect(after.bookings).toHaveLength(1);
    expect(after.slots).toHaveLength(3);
  });

  it('손님 번호로 입금 대기 중인 다른 예약이 있으면 PENDING_LIMIT이고 문의는 접수 상태 그대로다', async () => {
    // 준비
    const { db, studio, hall, inquiry } = await setup();
    const practice = await insertRoom(db, { studioId: studio.id });
    await insertBooking(db, {
      studioId: studio.id,
      roomId: practice.id,
      phoneNormalized: inquiry.phoneNormalized,
    });

    // 실행
    const result = approveInquiry(db, clock, approve(studio.id, inquiry.id));

    // 확인
    await expect(result).rejects.toMatchObject({ code: 'PENDING_LIMIT' });
    expect((await stateOf(inquiry.id, hall.id)).inquiry?.status).toBe('open');
  });

  it('기한 지난 입금 대기가 정리 칸이나 같은 번호를 잡고 있으면, 그 예약을 만료시키고 승인한다', async () => {
    // 준비: 기한 15:00이 지난 대기 2건 (정리 칸 16시, 손님과 같은 번호). 16:00에 승인
    const { db, studio, hall, inquiry } = await setup();
    const practice = await insertRoom(db, { studioId: studio.id });
    const onCleanup = await insertBooking(db, {
      studioId: studio.id,
      roomId: hall.id,
      date: DATE,
      hours: [16],
    });
    const samePhone = await insertBooking(db, {
      studioId: studio.id,
      roomId: practice.id,
      phoneNormalized: inquiry.phoneNormalized,
    });
    const later = fixedClock('2026-12-06 16:00');

    // 실행
    const booking = await approveInquiry(db, later, approve(studio.id, inquiry.id));

    // 확인
    expect(booking.status).toBe('pending_payment');
    for (const old of [onCleanup, samePhone]) {
      const [row] = await db.select().from(bookings).where(eq(bookings.id, old.id));
      expect(row?.status).toBe('expired');
    }
  });

  it('이미 처리된 문의의 승인이 실패하면, 기한 지난 다른 예약도 건드리지 않는다', async () => {
    // 준비: 거절된 문의, 그 칸을 잡은 기한 지난 대기
    const { db, studio, hall } = await setup();
    const inquiry = await insertInquiry(db, {
      studioId: studio.id,
      roomId: hall.id,
      status: 'rejected',
    });
    const stale = await insertBooking(db, {
      studioId: studio.id,
      roomId: hall.id,
      date: DATE,
      hours: [14],
    });

    // 실행
    const result = approveInquiry(
      db,
      fixedClock('2026-12-06 16:00'),
      approve(studio.id, inquiry.id),
    );

    // 확인
    await expect(result).rejects.toMatchObject({ code: 'INVALID_STATE' });
    const [row] = await db.select().from(bookings).where(eq(bookings.id, stale.id));
    expect(row?.status).toBe('pending_payment');
    expect(await db.select().from(slots).where(eq(slots.bookingId, stale.id))).toHaveLength(1);
    expect(await db.select().from(messages).where(eq(messages.bookingId, stale.id))).toEqual([]);
  });

  it('같은 문의에 승인과 거절이 동시에 오면 하나만 성공한다', async () => {
    // 준비
    const { db, studio, hall, inquiry } = await setup();

    // 실행
    const results = await Promise.allSettled([
      approveInquiry(db, clock, approve(studio.id, inquiry.id)),
      rejectInquiry(db, clock, {
        studioId: studio.id,
        inquiryId: inquiry.id,
        ownerEmail: OWNER,
        reason: '마감',
      }),
    ]);

    // 확인
    expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
    expect(results.filter((r) => r.status === 'rejected')).toEqual([
      expect.objectContaining({ reason: expect.objectContaining({ code: 'INVALID_STATE' }) }),
    ]);
    const after = await stateOf(inquiry.id, hall.id);
    expect(after.bookings.length).toBe(after.inquiry?.status === 'approved' ? 1 : 0);
    expect(after.slots.length).toBe(after.inquiry?.status === 'approved' ? 3 : 0);
  });

  it('아트홀 최소 2시간보다 짧으면 VALIDATION이다', async () => {
    // 준비
    const { db, studio, inquiry } = await setup();

    // 실행 · 확인
    await expect(
      approveInquiry(db, clock, approve(studio.id, inquiry.id, { hours: [14] })),
    ).rejects.toMatchObject({
      code: 'VALIDATION',
    });
  });

  it('승인 날짜가 없는 날짜면 VALIDATION이다', async () => {
    // 준비
    const { db, studio, inquiry } = await setup();

    // 실행 · 확인
    await expect(
      approveInquiry(db, clock, approve(studio.id, inquiry.id, { date: '2026-02-30' })),
    ).rejects.toMatchObject({ code: 'VALIDATION' });
  });

  it('예약을 받지 않게 된 홀의 문의를 승인하면 NOT_FOUND다', async () => {
    // 준비
    const { db, studio } = await setup();
    const closed = await insertRoom(db, {
      studioId: studio.id,
      kind: 'hall',
      bookingMode: 'inquiry',
      isActive: false,
    });
    const inquiry = await insertInquiry(db, { studioId: studio.id, roomId: closed.id });

    // 실행 · 확인
    await expect(approveInquiry(db, clock, approve(studio.id, inquiry.id))).rejects.toMatchObject({
      code: 'NOT_FOUND',
    });
  });

  it('개인정보를 지운 문의는 승인할 수 없다 (INVALID_STATE)', async () => {
    // 준비
    const { db, studio, hall } = await setup();
    const inquiry = await insertInquiry(db, {
      studioId: studio.id,
      roomId: hall.id,
      customerName: null,
      phoneNormalized: null,
      email: null,
      piiDeletedAt: clock.now(),
    });

    // 실행 · 확인
    await expect(approveInquiry(db, clock, approve(studio.id, inquiry.id))).rejects.toMatchObject({
      code: 'INVALID_STATE',
    });
  });

  it('토큰 비밀값이 비어 있으면 승인하지 않고 INTERNAL이다', async () => {
    // 준비
    const { db, studio, hall, inquiry } = await setup();

    // 실행
    const result = approveInquiry(db, clock, {
      ...approve(studio.id, inquiry.id),
      tokenSecret: '',
    });

    // 확인
    await expect(result).rejects.toMatchObject({ code: 'INTERNAL' });
    expect((await stateOf(inquiry.id, hall.id)).inquiry?.status).toBe('open');
  });

  it('없는 문의나 다른 업체의 문의는 NOT_FOUND다', async () => {
    // 준비
    const { db, inquiry } = await setup();
    const other = await insertStudio(db);

    // 실행 · 확인
    await expect(approveInquiry(db, clock, approve(other.id, inquiry.id))).rejects.toMatchObject({
      code: 'NOT_FOUND',
    });
    await expect(
      rejectInquiry(db, clock, {
        studioId: other.id,
        inquiryId: inquiry.id,
        ownerEmail: OWNER,
        reason: '마감',
      }),
    ).rejects.toMatchObject({ code: 'NOT_FOUND' });
  });
});

describe('아트홀 문의 거절', () => {
  it('거절하면 문의가 거절되고 이유와 사장님 이메일이 남고, 손님 거절 안내 메일이 기록된다', async () => {
    // 준비
    const { db, studio, hall, inquiry } = await setup();

    // 실행
    const result = await rejectInquiry(db, clock, {
      studioId: studio.id,
      inquiryId: inquiry.id,
      ownerEmail: OWNER,
      reason: '그날은 대관이 찼습니다',
    });

    // 확인
    expect(result).toEqual({ inquiryId: inquiry.id, status: 'rejected' });
    const after = await stateOf(inquiry.id, hall.id);
    expect(after.inquiry).toMatchObject({
      status: 'rejected',
      rejectReason: '그날은 대관이 찼습니다',
      decidedByEmail: OWNER,
      decidedAt: clock.now(),
    });
    expect(await db.select().from(messages).where(eq(messages.inquiryId, inquiry.id))).toEqual([
      expect.objectContaining({
        kind: 'inquiry_rejected',
        recipientRole: 'guest',
        recipient: 'guest@example.com',
      }),
    ]);
  });

  it.each(['approved', 'rejected'] as const)(
    '이미 %s 문의를 거절하면 INVALID_STATE이고 메일 기록은 없다',
    async (status) => {
      // 준비
      const { db, studio, hall } = await setup();
      const inquiry = await insertInquiry(db, { studioId: studio.id, roomId: hall.id, status });

      // 실행
      const result = rejectInquiry(db, clock, {
        studioId: studio.id,
        inquiryId: inquiry.id,
        ownerEmail: OWNER,
        reason: '마감',
      });

      // 확인
      await expect(result).rejects.toMatchObject({ code: 'INVALID_STATE' });
      expect(await db.select().from(messages).where(eq(messages.inquiryId, inquiry.id))).toEqual(
        [],
      );
    },
  );
});
