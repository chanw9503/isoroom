import { fixedClock } from '@shared/time/kst';
import { getDb } from '@worker/db/client';
import { bookingEvents, bookings, messages, slots } from '@worker/db/schema';
import { expirePendingBookings } from '@worker/jobs/expire-pending-bookings';
import { confirmBooking } from '@worker/services/admin-booking';
import { createBooking } from '@worker/services/booking';
import { env } from 'cloudflare:workers';
import { eq } from 'drizzle-orm';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { insertBooking, insertRoom, insertStudio } from '../../support/builders';

// builders의 기본 예약은 2026-12-06 13:00에 만들어져 입금 기한이 15:00이다
const AFTER_DEADLINE = fixedClock('2026-12-06 15:00');
const BEFORE_DEADLINE = fixedClock('2026-12-06 14:59');

async function setup() {
  const db = getDb(env);
  const studio = await insertStudio(db);
  const room = await insertRoom(db, { studioId: studio.id });
  return { db, studio, room };
}

async function stateOf(id: string) {
  const db = getDb(env);
  const [row] = await db.select().from(bookings).where(eq(bookings.id, id));
  return {
    status: row?.status,
    slots: await db.select().from(slots).where(eq(slots.bookingId, id)),
    events: await db.select().from(bookingEvents).where(eq(bookingEvents.bookingId, id)),
    mails: (await db.select().from(messages).where(eq(messages.bookingId, id))).map((m) => m.kind),
  };
}

describe('5분 자동 만료', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('기한 지난 입금 대기는 만료되고, 시간칸이 풀리고, 상태 기록과 만료 메일이 남는다', async () => {
    // 준비
    const { db, studio, room } = await setup();
    const booking = await insertBooking(db, {
      studioId: studio.id,
      roomId: room.id,
      hours: [14, 15],
    });

    // 실행
    const result = await expirePendingBookings(db, AFTER_DEADLINE, studio.id);

    // 확인
    expect(result.expired).toBeGreaterThanOrEqual(1);
    const after = await stateOf(booking.id);
    expect(after.status).toBe('expired');
    expect(after.slots).toEqual([]);
    expect(after.events).toEqual([
      expect.objectContaining({
        fromStatus: 'pending_payment',
        toStatus: 'expired',
        actor: 'system',
      }),
    ]);
    expect(after.mails).toEqual(['booking_expired']);
  });

  it('확정 예약은 입금 기한 시각이 지나도 그대로다', async () => {
    // 준비
    const { db, studio, room } = await setup();
    const confirmed = await insertBooking(db, {
      studioId: studio.id,
      roomId: room.id,
      hours: [15],
      status: 'confirmed',
    });

    // 실행
    await expirePendingBookings(db, AFTER_DEADLINE, studio.id);

    // 확인
    const c = await stateOf(confirmed.id);
    expect(c).toMatchObject({ status: 'confirmed', events: [], mails: [] });
    expect(c.slots).toHaveLength(1);
  });

  it('기한 1분 전에는 만료되지 않는다', async () => {
    // 준비
    const { db, studio, room } = await setup();
    const booking = await insertBooking(db, { studioId: studio.id, roomId: room.id });

    // 실행
    await expirePendingBookings(db, BEFORE_DEADLINE, studio.id);

    // 확인
    expect(await stateOf(booking.id)).toMatchObject({
      status: 'pending_payment',
      events: [],
      mails: [],
    });
  });

  it('사장님 입금 확인과 자동 만료가 겹쳐도 둘 중 하나만 반영되고, 확인된 예약에는 만료 메일이 없다', async () => {
    // 준비: 확인은 기한 1분 전, 만료는 기한 시각에 동시에 실행
    const { db, studio, room } = await setup();
    const booking = await insertBooking(db, { studioId: studio.id, roomId: room.id });

    // 실행
    const [confirm] = await Promise.allSettled([
      confirmBooking(db, BEFORE_DEADLINE, {
        studioId: studio.id,
        bookingId: booking.id,
        ownerEmail: 'o@example.com',
      }),
      expirePendingBookings(db, AFTER_DEADLINE, studio.id),
    ]);

    // 확인
    const after = await stateOf(booking.id);
    expect(after.events).toHaveLength(1);
    expect(after.mails).toEqual([
      after.status === 'confirmed' ? 'booking_confirmed' : 'booking_expired',
    ]);
    expect(confirm.status).toBe(after.status === 'confirmed' ? 'fulfilled' : 'rejected');
  });

  it('한 건 저장이 실패해도 나머지는 처리한다', async () => {
    // 준비
    const { db, studio, room } = await setup();
    const first = await insertBooking(db, { studioId: studio.id, roomId: room.id, hours: [14] });
    const second = await insertBooking(db, { studioId: studio.id, roomId: room.id, hours: [15] });
    vi.spyOn(db, 'batch').mockRejectedValueOnce(new Error('D1_ERROR: busy'));
    const errorLog = vi.spyOn(console, 'error').mockImplementation(() => undefined);

    // 실행
    await expirePendingBookings(db, AFTER_DEADLINE, studio.id);

    // 확인: 둘 중 하나는 실패했고 다른 하나는 만료됐다
    const statuses = [(await stateOf(first.id)).status, (await stateOf(second.id)).status].sort();
    expect(statuses).toEqual(['expired', 'pending_payment']);
    expect(errorLog).toHaveBeenCalledWith(
      expect.objectContaining({ code: 'INTERNAL', route: 'cron:expire-pending-bookings' }),
    );
  });

  it('두 번 돌려도 만료 메일과 상태 기록은 한 번만 남는다', async () => {
    // 준비
    const { db, studio, room } = await setup();
    const booking = await insertBooking(db, { studioId: studio.id, roomId: room.id });

    // 실행
    await expirePendingBookings(db, AFTER_DEADLINE, studio.id);
    const second = await expirePendingBookings(db, AFTER_DEADLINE, studio.id);

    // 확인
    expect(second.expired).toBe(0);
    const after = await stateOf(booking.id);
    expect(after.events).toHaveLength(1);
    expect(after.mails).toEqual(['booking_expired']);
  });

  it('다른 업체의 기한 지난 입금 대기는 건드리지 않는다', async () => {
    // 준비
    const { db, studio } = await setup();
    const other = await setup();
    const booking = await insertBooking(db, { studioId: other.studio.id, roomId: other.room.id });

    // 실행
    await expirePendingBookings(db, AFTER_DEADLINE, studio.id);

    // 확인
    expect(await stateOf(booking.id)).toMatchObject({ status: 'pending_payment', events: [] });
  });

  it('한 번에 50건까지만 만료하고, 남은 건은 다음 실행이 처리한다', async () => {
    // 준비: 같은 방 서로 다른 날 51건
    const { db, studio, room } = await setup();
    for (let day = 1; day <= 51; day += 1) {
      const date = `2027-01-${String(((day - 1) % 31) + 1).padStart(2, '0')}`;
      const hour = day <= 31 ? 14 : 15;
      await insertBooking(db, { studioId: studio.id, roomId: room.id, date, hours: [hour] });
    }

    // 실행
    const first = await expirePendingBookings(db, AFTER_DEADLINE, studio.id);
    const second = await expirePendingBookings(db, AFTER_DEADLINE, studio.id);

    // 확인
    expect([first.expired, second.expired]).toEqual([50, 1]);
  });

  it('자동 만료와 같은 칸의 새 신청이 겹쳐도 새 신청은 저장되고, 만료 기록과 메일은 한 번만 남는다', async () => {
    // 준비: 12-07 14시를 잡고 있던 입금 대기의 기한(15:00)이 지났다
    const { db, studio, room } = await setup();
    const stale = await insertBooking(db, { studioId: studio.id, roomId: room.id, hours: [14] });

    // 실행
    const [created] = await Promise.all([
      createBooking(
        db,
        AFTER_DEADLINE,
        {
          roomId: room.id,
          date: '2026-12-07',
          hours: [14],
          name: '김철수',
          phone: '010-7777-0001',
          email: 'guest@example.com',
          headcount: 2,
        },
        {
          studioId: studio.id,
          idempotencyKey: crypto.randomUUID(),
          tokenSecret: env.BOOKING_TOKEN_SECRET,
        },
      ),
      expirePendingBookings(db, AFTER_DEADLINE, studio.id),
    ]);

    // 확인
    expect(created.booking.status).toBe('pending_payment');
    const after = await stateOf(stale.id);
    expect(after.status).toBe('expired');
    expect(after.events).toHaveLength(1);
    expect(after.mails).toEqual(['booking_expired']);
  });

  it('만료할 예약을 찾다가 실패하면 로그를 남기고 0건으로 끝난다', async () => {
    // 준비
    const { db, studio } = await setup();
    vi.spyOn(db, 'select').mockImplementationOnce(() => {
      throw new Error('D1_ERROR: unavailable');
    });
    const errorLog = vi.spyOn(console, 'error').mockImplementation(() => undefined);

    // 실행
    const result = await expirePendingBookings(db, AFTER_DEADLINE, studio.id);

    // 확인
    expect(result).toEqual({ expired: 0 });
    expect(errorLog).toHaveBeenCalledWith(
      expect.objectContaining({ code: 'INTERNAL', route: 'cron:expire-pending-bookings' }),
    );
  });
});
