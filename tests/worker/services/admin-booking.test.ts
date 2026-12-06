import { fixedClock, minutes } from '@shared/time/kst';
import { getDb } from '@worker/db/client';
import { bookingEvents, bookings, messages, slots } from '@worker/db/schema';
import { cancelBooking, confirmBooking, listBookings } from '@worker/services/admin-booking';
import { createBooking } from '@worker/services/booking';
import { env } from 'cloudflare:workers';
import { eq } from 'drizzle-orm';
import { describe, expect, it } from 'vitest';

import { insertBooking, insertRoom, insertStudio } from '../../support/builders';

// 2026-12-06 13:00 (한국 시간). builders의 기본 예약은 이 시각에 만들어져 기한이 15:00이다
const clock = fixedClock('2026-12-06 13:00');
const DATE = '2026-12-07';
const OWNER = 'owner@example.com';

async function setup() {
  const db = getDb(env);
  const studio = await insertStudio(db);
  const room = await insertRoom(db, { studioId: studio.id });
  return { db, studio, room };
}

async function bookingOf(id: string) {
  const db = getDb(env);
  const [row] = await db.select().from(bookings).where(eq(bookings.id, id));
  return {
    row,
    slots: await db.select().from(slots).where(eq(slots.bookingId, id)),
    events: await db.select().from(bookingEvents).where(eq(bookingEvents.bookingId, id)),
    messages: await db.select().from(messages).where(eq(messages.bookingId, id)),
  };
}

const args = (studioId: string, bookingId: string) => ({ studioId, bookingId, ownerEmail: OWNER });

describe('입금 확인', () => {
  it('입금 대기이고 기한 전이면 확정되고, 상태 기록(사장님 이메일)과 손님 확정 메일 기록이 생긴다', async () => {
    // 준비
    const { db, studio, room } = await setup();
    const booking = await insertBooking(db, { studioId: studio.id, roomId: room.id });

    // 실행
    const result = await confirmBooking(db, clock, args(studio.id, booking.id));

    // 확인
    expect(result.status).toBe('confirmed');
    const after = await bookingOf(booking.id);
    expect(after.row?.status).toBe('confirmed');
    expect(after.slots).toHaveLength(1);
    expect(after.events).toEqual([
      expect.objectContaining({
        fromStatus: 'pending_payment',
        toStatus: 'confirmed',
        actor: 'owner',
        actorEmail: OWNER,
      }),
    ]);
    expect(after.messages).toEqual([
      expect.objectContaining({
        kind: 'booking_confirmed',
        recipientRole: 'guest',
        status: 'queued',
      }),
    ]);
  });

  it('기한 지난 예약의 칸을 새 손님이 잡은 뒤 옛 예약을 확인하면 INVALID_STATE이고 새 예약은 그대로다', async () => {
    // 준비: 옛 예약 기한은 15:00. 16:00에 새 손님이 같은 칸을 신청한다
    const { db, studio, room } = await setup();
    const old = await insertBooking(db, {
      studioId: studio.id,
      roomId: room.id,
      date: DATE,
      hours: [20],
    });
    const later = fixedClock('2026-12-06 16:00');
    const fresh = await createBooking(
      db,
      later,
      {
        roomId: room.id,
        date: DATE,
        hours: [20],
        name: '김철수',
        phone: '010-7777-0001',
        email: 'b@example.com',
        headcount: 1,
      },
      {
        studioId: studio.id,
        idempotencyKey: crypto.randomUUID(),
        tokenSecret: env.BOOKING_TOKEN_SECRET,
      },
    );

    // 실행
    const result = confirmBooking(db, later, args(studio.id, old.id));

    // 확인
    await expect(result).rejects.toMatchObject({ code: 'INVALID_STATE' });
    const taken = await db.select().from(slots).where(eq(slots.roomId, room.id));
    expect(taken).toHaveLength(1);
    const [newRow] = await db.select().from(bookings).where(eq(bookings.code, fresh.booking.code));
    expect(taken[0]?.bookingId).toBe(newRow?.id);
    // 옛 예약은 새 신청 때 만료됐고(만료 메일 기록), 확정 메일은 없다
    const oldAfter = await bookingOf(old.id);
    expect(oldAfter.row?.status).toBe('expired');
    expect(oldAfter.messages.map((m) => m.kind)).toEqual(['booking_expired']);
  });

  it('기한 시각 정각에 확인하면 INVALID_STATE이고, 1분 전이면 확정된다', async () => {
    // 준비: 기한 15:00
    const { db, studio, room } = await setup();
    const onTime = await insertBooking(db, { studioId: studio.id, roomId: room.id, hours: [18] });
    const late = await insertBooking(db, { studioId: studio.id, roomId: room.id, hours: [19] });
    const deadline = fixedClock('2026-12-06 15:00');
    const oneMinuteBefore = { now: () => deadline.now() - minutes(1) };

    // 실행 · 확인
    await expect(
      confirmBooking(db, oneMinuteBefore, args(studio.id, onTime.id)),
    ).resolves.toMatchObject({
      status: 'confirmed',
    });
    await expect(confirmBooking(db, deadline, args(studio.id, late.id))).rejects.toMatchObject({
      code: 'INVALID_STATE',
    });
    expect((await bookingOf(late.id)).row?.status).toBe('pending_payment');
  });

  it('없는 예약이나 다른 업체의 예약은 NOT_FOUND다', async () => {
    // 준비
    const { db, studio, room } = await setup();
    const booking = await insertBooking(db, { studioId: studio.id, roomId: room.id });
    const other = await insertStudio(db);

    // 실행 · 확인
    await expect(confirmBooking(db, clock, args(studio.id, 'nope'))).rejects.toMatchObject({
      code: 'NOT_FOUND',
    });
    await expect(confirmBooking(db, clock, args(other.id, booking.id))).rejects.toMatchObject({
      code: 'NOT_FOUND',
    });
    expect((await bookingOf(booking.id)).row?.status).toBe('pending_payment');
  });
});

describe('그림에 없는 상태 변경', () => {
  const cases = [
    { action: '확인', from: 'confirmed' },
    { action: '확인', from: 'expired' },
    { action: '확인', from: 'cancelled' },
    { action: '취소', from: 'expired' },
    { action: '취소', from: 'cancelled' },
  ] as const;

  it.each(cases)(
    '$from 예약을 $action하면 INVALID_STATE이고 아무것도 바뀌지 않는다',
    async ({ action, from }) => {
      // 준비
      const { db, studio, room } = await setup();
      const booking = await insertBooking(db, {
        studioId: studio.id,
        roomId: room.id,
        status: from,
        depositDeadlineAt: null,
      });
      const run = action === '확인' ? confirmBooking : cancelBooking;

      // 실행
      const result = run(db, clock, args(studio.id, booking.id));

      // 확인
      await expect(result).rejects.toMatchObject({ code: 'INVALID_STATE' });
      const after = await bookingOf(booking.id);
      expect(after.row?.status).toBe(from);
      expect(after.slots).toHaveLength(1);
      expect(after.events).toEqual([]);
      expect(after.messages).toEqual([]);
    },
  );
});

describe('예약 취소', () => {
  it.each(['pending_payment', 'confirmed'] as const)(
    '%s 예약을 취소하면 시간칸이 풀려 그 시간을 바로 다시 신청할 수 있다',
    async (from) => {
      // 준비
      const { db, studio, room } = await setup();
      const booking = await insertBooking(db, {
        studioId: studio.id,
        roomId: room.id,
        date: DATE,
        hours: [14],
        status: from,
      });

      // 실행
      const result = await cancelBooking(db, clock, args(studio.id, booking.id));

      // 확인
      expect(result.status).toBe('cancelled');
      const after = await bookingOf(booking.id);
      expect(after.slots).toEqual([]);
      expect(after.events).toEqual([
        expect.objectContaining({
          fromStatus: from,
          toStatus: 'cancelled',
          actor: 'owner',
          actorEmail: OWNER,
        }),
      ]);
      expect(after.messages).toEqual([
        expect.objectContaining({ kind: 'booking_cancelled', recipientRole: 'guest' }),
      ]);
      const again = await createBooking(
        db,
        clock,
        {
          roomId: room.id,
          date: DATE,
          hours: [14],
          name: '김철수',
          phone: '010-7777-0002',
          email: 'b@example.com',
          headcount: 1,
        },
        {
          studioId: studio.id,
          idempotencyKey: crypto.randomUUID(),
          tokenSecret: env.BOOKING_TOKEN_SECRET,
        },
      );
      expect(again.booking.status).toBe('pending_payment');
    },
  );

  it('기한이 지난 입금 대기는 취소할 수 없다 (INVALID_STATE, 자동 만료가 처리한다)', async () => {
    // 준비: 기한 15:00, 16:00에 취소
    const { db, studio, room } = await setup();
    const booking = await insertBooking(db, { studioId: studio.id, roomId: room.id });

    // 실행
    const result = cancelBooking(db, fixedClock('2026-12-06 16:00'), args(studio.id, booking.id));

    // 확인
    await expect(result).rejects.toMatchObject({ code: 'INVALID_STATE' });
    const after = await bookingOf(booking.id);
    expect(after.row?.status).toBe('pending_payment');
    expect(after.messages).toEqual([]);
  });

  it('이메일이 없는 예약(빠른 입력)을 취소하면 메일 기록은 남기지 않는다', async () => {
    // 준비
    const { db, studio, room } = await setup();
    const booking = await insertBooking(db, {
      studioId: studio.id,
      roomId: room.id,
      status: 'confirmed',
      source: 'phone',
      email: null,
      depositDeadlineAt: null,
    });

    // 실행
    await cancelBooking(db, clock, args(studio.id, booking.id));

    // 확인
    expect((await bookingOf(booking.id)).messages).toEqual([]);
  });

  it('같은 예약에 입금 확인이 동시에 두 번 오면 하나만 성공하고 기록·메일은 한 번이다', async () => {
    // 준비
    const { db, studio, room } = await setup();
    const booking = await insertBooking(db, { studioId: studio.id, roomId: room.id });

    // 실행
    const results = await Promise.allSettled([
      confirmBooking(db, clock, args(studio.id, booking.id)),
      confirmBooking(db, clock, args(studio.id, booking.id)),
    ]);

    // 확인
    expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
    expect(results.filter((r) => r.status === 'rejected')).toEqual([
      expect.objectContaining({ reason: expect.objectContaining({ code: 'INVALID_STATE' }) }),
    ]);
    const after = await bookingOf(booking.id);
    expect(after.events).toHaveLength(1);
    expect(after.messages).toHaveLength(1);
  });

  it('같은 예약에 확인과 취소가 동시에 와도 끝은 취소이고 시간칸이 남지 않는다', async () => {
    // 준비: 어느 쪽이 먼저든 (확인→취소 둘 다 성공, 또는 취소→확인 거절) 결과는 같아야 한다
    const { db, studio, room } = await setup();
    const booking = await insertBooking(db, { studioId: studio.id, roomId: room.id });

    // 실행
    const results = await Promise.allSettled([
      confirmBooking(db, clock, args(studio.id, booking.id)),
      cancelBooking(db, clock, args(studio.id, booking.id)),
    ]);

    // 확인
    expect(results[1]?.status).toBe('fulfilled');
    const after = await bookingOf(booking.id);
    expect(after.row?.status).toBe('cancelled');
    expect(after.slots).toEqual([]);
    expect(after.events.at(-1)).toMatchObject({ toStatus: 'cancelled' });
  });
});

describe('예약 목록', () => {
  it('그날 예약을 주고, 입금 대기는 기한 임박순으로 맨 위에 둔다', async () => {
    // 준비
    const { db, studio, room } = await setup();
    const at = clock.now();
    const confirmedEarly = await insertBooking(db, {
      studioId: studio.id,
      roomId: room.id,
      hours: [10],
      status: 'confirmed',
      depositDeadlineAt: null,
    });
    const pendingLate = await insertBooking(db, {
      studioId: studio.id,
      roomId: room.id,
      hours: [12],
      depositDeadlineAt: at + minutes(90),
    });
    const pendingSoon = await insertBooking(db, {
      studioId: studio.id,
      roomId: room.id,
      hours: [16],
      depositDeadlineAt: at + minutes(30),
    });
    await insertBooking(db, {
      studioId: studio.id,
      roomId: room.id,
      hours: [11],
      date: '2026-12-08',
    });
    const other = await insertStudio(db);
    const otherRoom = await insertRoom(db, { studioId: other.id });
    await insertBooking(db, { studioId: other.id, roomId: otherRoom.id, hours: [13] });

    // 실행
    const list = await listBookings(db, clock, { studioId: studio.id, date: '2026-12-07' });

    // 확인
    expect(list.map((b) => b.id)).toEqual([pendingSoon.id, pendingLate.id, confirmedEarly.id]);
    expect(list[0]).toMatchObject({
      roomName: room.name,
      customerName: '홍길동',
      status: 'pending_payment',
    });
  });

  it('없는 날짜 형식이면 VALIDATION이다', async () => {
    // 준비
    const { db, studio } = await setup();

    // 실행 · 확인
    await expect(
      listBookings(db, clock, { studioId: studio.id, date: '2026-02-30' }),
    ).rejects.toMatchObject({
      code: 'VALIDATION',
    });
  });
});
