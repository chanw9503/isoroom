import { fixedClock, minutes, type Clock } from '@shared/time/kst';
import { getDb } from '@worker/db/client';
import { bookingEvents, bookings, messages, rooms, slots } from '@worker/db/schema';
import { assertHuman } from '@worker/middleware/turnstile';
import { AppError } from '@worker/errors/app-error';
import { tokenMatches } from '@worker/lib/token';
import { createBooking, type CreateBookingInput } from '@worker/services/booking';
import { env } from 'cloudflare:workers';
import { and, eq } from 'drizzle-orm';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { insertBooking, insertRoom, insertStudio } from '../../support/builders';

// 2026-12-06 13:00 (한국 시간)에 2026-12-07 칸을 신청한다
const clock = fixedClock('2026-12-06 13:00');
const DATE = '2026-12-07';

let phoneSeq = 0;
/** 테스트마다 다른 휴대폰 번호 (같은 번호 규칙에 서로 걸리지 않게) */
const nextPhone = () => `010-5555-${String((phoneSeq += 1)).padStart(4, '0')}`;

async function setup(over: Partial<typeof rooms.$inferInsert> = {}) {
  const db = getDb(env);
  const studio = await insertStudio(db);
  const room = await insertRoom(db, { studioId: studio.id, hourlyRate: 8000, ...over });
  return { db, studio, room };
}

function input(roomId: string, over: Partial<CreateBookingInput> = {}): CreateBookingInput {
  return {
    roomId,
    date: DATE,
    hours: [14, 15],
    name: '홍길동',
    phone: nextPhone(),
    email: 'guest@example.com',
    headcount: 3,
    ...over,
  };
}

function create(
  studioId: string,
  body: CreateBookingInput,
  { key = crypto.randomUUID(), at = clock }: { key?: string; at?: Clock } = {},
) {
  return createBooking(getDb(env), at, body, {
    studioId,
    idempotencyKey: key,
    tokenSecret: env.BOOKING_TOKEN_SECRET,
  });
}

async function rowsOf(roomId: string) {
  const db = getDb(env);
  return {
    bookings: await db.select().from(bookings).where(eq(bookings.roomId, roomId)),
    slots: await db.select().from(slots).where(eq(slots.roomId, roomId)),
  };
}

describe('예약 신청', () => {
  describe('빈 칸을 신청하면', () => {
    it('입금 대기 1건과 시간칸 2개가 생긴다', async () => {
      // 준비
      const { studio, room } = await setup();

      // 실행
      const result = await create(studio.id, input(room.id));

      // 확인
      expect(result.replayed).toBe(false);
      expect(result.booking).toMatchObject({
        roomId: room.id,
        date: DATE,
        startHour: 14,
        endHour: 16,
        status: 'pending_payment',
      });
      expect(result.booking.code).toMatch(/^\d{8}$/);
      const rows = await rowsOf(room.id);
      expect(rows.bookings).toHaveLength(1);
      expect(rows.slots.map((s) => s.hour).sort()).toEqual([14, 15]);
    });

    it('금액·입금 기한·입금자명은 서버가 정한다', async () => {
      // 준비
      const { studio, room } = await setup({ hourlyRate: 9000 });

      // 실행
      const { booking } = await create(studio.id, input(room.id, { name: '김 철수' }));

      // 확인 (기한 = min(신청 13:00 + 2시간, 시작 12/07 14:00 − 30분) = 12/06 15:00)
      expect(booking.amount).toBe(18000);
      expect(booking.depositDeadlineAt).toBe(fixedClock('2026-12-06 15:00').now());
      expect(booking.payerName).toBe(`김철수${booking.code.slice(-4)}`);
    });

    it('금액은 예약에 고정되어, 나중에 요금이 바뀌어도 그대로다', async () => {
      // 준비
      const { db, studio, room } = await setup({ hourlyRate: 8000 });
      const { booking } = await create(studio.id, input(room.id));

      // 실행
      await db.update(rooms).set({ hourlyRate: 20000 }).where(eq(rooms.id, room.id));

      // 확인
      const [row] = await db.select().from(bookings).where(eq(bookings.code, booking.code));
      expect(row?.amount).toBe(16000);
    });

    it('상태 기록 1건과 "대기" 메일 기록 2건(손님·사장님)이 함께 생긴다', async () => {
      // 준비
      const { db, studio, room } = await setup();

      // 실행
      const { booking } = await create(studio.id, input(room.id, { email: 'me@example.com' }));

      // 확인
      const [row] = await db.select().from(bookings).where(eq(bookings.code, booking.code));
      const events = await db
        .select()
        .from(bookingEvents)
        .where(eq(bookingEvents.bookingId, row?.id ?? ''));
      expect(events).toMatchObject([
        { fromStatus: null, toStatus: 'pending_payment', actor: 'guest' },
      ]);
      const mails = await db
        .select()
        .from(messages)
        .where(eq(messages.bookingId, row?.id ?? ''));
      expect(mails.map((m) => [m.recipientRole, m.kind, m.recipient, m.status]).sort()).toEqual([
        ['guest', 'booking_received', 'me@example.com', 'queued'],
        ['owner', 'owner_new_booking', studio.ownerEmail, 'queued'],
      ]);
    });

    it('연락처는 한 형식으로 저장한다', async () => {
      // 준비
      const { db, studio, room } = await setup();

      // 실행
      const { booking } = await create(studio.id, input(room.id, { phone: '+82 10-7777-0001' }));

      // 확인
      const [row] = await db.select().from(bookings).where(eq(bookings.code, booking.code));
      expect(row?.phoneNormalized).toBe('01077770001');
    });

    it('응답의 토큰은 DB에 해시로만 있고, 그 해시와 맞는다', async () => {
      // 준비
      const { db, studio, room } = await setup();

      // 실행
      const { booking, token } = await create(studio.id, input(room.id));

      // 확인
      const [row] = await db.select().from(bookings).where(eq(bookings.code, booking.code));
      expect(row?.tokenHash).not.toBe(token);
      expect(await tokenMatches(token, row?.tokenHash ?? '')).toBe(true);
    });
  });

  describe('시간칸이 이미 차 있으면', () => {
    it('같은 방·시간에 두 신청이 동시에 오면 하나만 성공하고 나머지는 SLOT_TAKEN이다', async () => {
      // 준비
      const { studio, room } = await setup();

      // 실행
      const results = await Promise.allSettled([
        create(studio.id, input(room.id)),
        create(studio.id, input(room.id)),
      ]);

      // 확인
      expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
      const [failed] = results.filter((r) => r.status === 'rejected');
      expect(failed?.reason).toMatchObject({ code: 'SLOT_TAKEN' });
      expect((await rowsOf(room.id)).bookings).toHaveLength(1);
    });

    it('신청 칸 중 한 칸이라도 차 있으면 아무것도 저장되지 않는다', async () => {
      // 준비
      const { studio, room } = await setup();
      await insertBooking(getDb(env), {
        studioId: studio.id,
        roomId: room.id,
        date: DATE,
        hours: [15],
        status: 'confirmed',
      });

      // 실행
      const result = create(studio.id, input(room.id, { hours: [14, 15] }));

      // 확인
      await expect(result).rejects.toMatchObject({ code: 'SLOT_TAKEN' });
      const rows = await rowsOf(room.id);
      expect(rows.bookings).toHaveLength(1);
      expect(rows.slots.map((s) => s.hour)).toEqual([15]);
    });

    it('기한 지난 입금 대기의 칸이면 옛 예약을 만료시키고 새 예약을 저장한다', async () => {
      // 준비
      const { db, studio, room } = await setup();
      const old = await insertBooking(db, {
        studioId: studio.id,
        roomId: room.id,
        date: DATE,
        hours: [15, 16],
        depositDeadlineAt: clock.now() - minutes(1),
      });

      // 실행
      const { booking } = await create(studio.id, input(room.id, { hours: [14, 15] }));

      // 확인
      const [oldRow] = await db.select().from(bookings).where(eq(bookings.id, old.id));
      expect(oldRow?.status).toBe('expired');
      const oldSlots = await db.select().from(slots).where(eq(slots.bookingId, old.id));
      expect(oldSlots).toEqual([]);
      const events = await db
        .select()
        .from(bookingEvents)
        .where(eq(bookingEvents.bookingId, old.id));
      expect(events).toMatchObject([
        { fromStatus: 'pending_payment', toStatus: 'expired', actor: 'system' },
      ]);
      const rows = await rowsOf(room.id);
      expect(rows.slots.map((s) => s.hour).sort()).toEqual([14, 15]);
      expect(booking.status).toBe('pending_payment');
    });

    it('입금 기한이 바로 지금인 대기의 칸도 만료시키고 새 예약을 저장한다', async () => {
      // 준비
      const { db, studio, room } = await setup();
      const old = await insertBooking(db, {
        studioId: studio.id,
        roomId: room.id,
        date: DATE,
        hours: [14],
        depositDeadlineAt: clock.now(),
      });

      // 실행
      const { booking } = await create(studio.id, input(room.id, { hours: [14] }));

      // 확인
      expect(booking.status).toBe('pending_payment');
      const [oldRow] = await db.select().from(bookings).where(eq(bookings.id, old.id));
      expect(oldRow?.status).toBe('expired');
    });

    it('옛 예약을 만료시키면 손님에게 보낼 만료 메일이 한 건 기록된다', async () => {
      // 준비
      const { db, studio, room } = await setup();
      const old = await insertBooking(db, {
        studioId: studio.id,
        roomId: room.id,
        date: DATE,
        hours: [14],
        email: 'old@example.com',
        depositDeadlineAt: clock.now() - minutes(1),
      });

      // 실행
      await create(studio.id, input(room.id, { hours: [14] }));

      // 확인
      const mails = await db.select().from(messages).where(eq(messages.bookingId, old.id));
      expect(mails).toMatchObject([
        {
          recipientRole: 'guest',
          recipient: 'old@example.com',
          kind: 'booking_expired',
          status: 'queued',
        },
      ]);
    });

    it('기한 지난 예약의 칸을 두 신청이 동시에 노리면 하나만 성공하고, 만료 기록과 메일은 한 건씩이다', async () => {
      // 준비
      const { db, studio, room } = await setup();
      const old = await insertBooking(db, {
        studioId: studio.id,
        roomId: room.id,
        date: DATE,
        hours: [14],
        depositDeadlineAt: clock.now() - minutes(1),
      });

      // 실행
      const results = await Promise.allSettled([
        create(studio.id, input(room.id, { hours: [14] })),
        create(studio.id, input(room.id, { hours: [14] })),
      ]);

      // 확인
      expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
      const events = await db
        .select()
        .from(bookingEvents)
        .where(eq(bookingEvents.bookingId, old.id));
      expect(events.filter((e) => e.toStatus === 'expired')).toHaveLength(1);
      const mails = await db.select().from(messages).where(eq(messages.bookingId, old.id));
      expect(mails).toHaveLength(1);
    });

    it('기한이 아직 남은 입금 대기의 칸이면 SLOT_TAKEN이고 옛 예약은 그대로다', async () => {
      // 준비
      const { db, studio, room } = await setup();
      const old = await insertBooking(db, {
        studioId: studio.id,
        roomId: room.id,
        date: DATE,
        hours: [15],
        depositDeadlineAt: clock.now() + minutes(1),
      });

      // 실행
      const result = create(studio.id, input(room.id, { hours: [14, 15] }));

      // 확인
      await expect(result).rejects.toMatchObject({ code: 'SLOT_TAKEN' });
      const [oldRow] = await db.select().from(bookings).where(eq(bookings.id, old.id));
      expect(oldRow?.status).toBe('pending_payment');
    });
  });

  describe('같은 번호로 입금 대기가 있으면', () => {
    it('기한 전이면 PENDING_LIMIT이다', async () => {
      // 준비
      const { studio, room } = await setup();
      const phone = nextPhone();
      await create(studio.id, input(room.id, { phone, hours: [10] }));

      // 실행
      const result = create(studio.id, input(room.id, { phone, hours: [18] }));

      // 확인
      await expect(result).rejects.toMatchObject({ code: 'PENDING_LIMIT' });
    });

    it('기한만 지나고 아직 만료 전이면, 옛 예약을 만료시키고 새 신청을 받는다', async () => {
      // 준비
      const { db, studio, room } = await setup();
      const old = await insertBooking(db, {
        studioId: studio.id,
        roomId: room.id,
        date: '2026-12-08',
        hours: [11],
        phoneNormalized: '01066660001',
        depositDeadlineAt: clock.now() - minutes(1),
      });

      // 실행
      const { booking } = await create(
        studio.id,
        input(room.id, { phone: '010-6666-0001', hours: [18] }),
      );

      // 확인
      expect(booking.status).toBe('pending_payment');
      const [oldRow] = await db.select().from(bookings).where(eq(bookings.id, old.id));
      expect(oldRow?.status).toBe('expired');
      const oldSlots = await db.select().from(slots).where(eq(slots.bookingId, old.id));
      expect(oldSlots).toEqual([]);
    });

    it('같은 번호(010…, +82…)의 신청이 동시에 두 개 오면 하나만 성공한다', async () => {
      // 준비
      const { studio, room } = await setup();

      // 실행
      const results = await Promise.allSettled([
        create(studio.id, input(room.id, { phone: '010-8888-0001', hours: [10] })),
        create(studio.id, input(room.id, { phone: '+82 10 8888 0001', hours: [18] })),
      ]);

      // 확인
      expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
      const [failed] = results.filter((r) => r.status === 'rejected');
      expect(failed?.reason).toMatchObject({ code: 'PENDING_LIMIT' });
    });
  });

  describe('같은 중복 방지 키로 다시 오면', () => {
    it('예약은 하나이고 같은 예약을 돌려준다', async () => {
      // 준비
      const { studio, room } = await setup();
      const body = input(room.id);
      const key = crypto.randomUUID();
      const first = await create(studio.id, body, { key });

      // 실행
      const second = await create(studio.id, body, { key });

      // 확인
      expect(second.replayed).toBe(true);
      expect(second.booking).toEqual(first.booking);
      expect((await rowsOf(room.id)).bookings).toHaveLength(1);
    });

    it('다시 돌려준 토큰으로도 예약이 열린다', async () => {
      // 준비
      const { db, studio, room } = await setup();
      const body = input(room.id);
      const key = crypto.randomUUID();
      await create(studio.id, body, { key });

      // 실행
      const second = await create(studio.id, body, { key });

      // 확인
      const [row] = await db
        .select()
        .from(bookings)
        .where(and(eq(bookings.roomId, room.id), eq(bookings.idempotencyKey, key)));
      expect(await tokenMatches(second.token, row?.tokenHash ?? '')).toBe(true);
    });

    it('처음과 같은 토큰을 주고, 처음 받은 토큰도 계속 열린다', async () => {
      // 준비
      const { db, studio, room } = await setup();
      const body = input(room.id);
      const key = crypto.randomUUID();
      const first = await create(studio.id, body, { key });

      // 실행
      const second = await create(studio.id, body, { key });

      // 확인
      expect(second.token).toBe(first.token);
      const [row] = await db.select().from(bookings).where(eq(bookings.idempotencyKey, key));
      expect(await tokenMatches(first.token, row?.tokenHash ?? '')).toBe(true);
    });

    it('같은 키로 동시에 두 번 와도 예약은 하나다', async () => {
      // 준비
      const { studio, room } = await setup();
      const body = input(room.id);
      const key = crypto.randomUUID();

      // 실행
      const results = await Promise.all([
        create(studio.id, body, { key }),
        create(studio.id, body, { key }),
      ]);

      // 확인
      expect(results.map((r) => r.replayed).sort()).toEqual([false, true]);
      expect(results[0]?.token).toBe(results[1]?.token);
      expect((await rowsOf(room.id)).bookings).toHaveLength(1);
    });

    it('그사이 입금 기한이 지났으면 확인 화면과 같이 만료로 보여준다', async () => {
      // 준비
      const { studio, room } = await setup();
      const body = input(room.id);
      const key = crypto.randomUUID();
      const first = await create(studio.id, body, { key });

      // 실행 (기한 = 12/06 15:00)
      const later = await create(studio.id, body, { key, at: fixedClock('2026-12-06 15:00') });

      // 확인
      expect(first.booking.status).toBe('pending_payment');
      expect(later.booking.status).toBe('expired');
    });

    it('키는 같은데 내용이 다르면 IDEMPOTENCY_MISMATCH다', async () => {
      // 준비
      const { studio, room } = await setup();
      const key = crypto.randomUUID();
      const body = input(room.id);
      await create(studio.id, body, { key });

      // 실행
      const result = create(studio.id, { ...body, hours: [18, 19] }, { key });

      // 확인
      await expect(result).rejects.toMatchObject({ code: 'IDEMPOTENCY_MISMATCH' });
    });
  });

  describe('신청할 수 없는 경우', () => {
    it('아트홀(문의 방식) 방은 바로 신청할 수 없다 (VALIDATION)', async () => {
      // 준비
      const { studio, room } = await setup({ kind: 'hall', bookingMode: 'inquiry' });

      // 실행
      const result = create(studio.id, input(room.id));

      // 확인
      await expect(result).rejects.toMatchObject({ code: 'VALIDATION' });
      expect((await rowsOf(room.id)).bookings).toEqual([]);
    });

    it('없는 방이나 다른 업체의 방은 NOT_FOUND다', async () => {
      // 준비
      const { studio } = await setup();
      const other = await setup();

      // 실행
      const result = create(studio.id, input(other.room.id));

      // 확인
      await expect(result).rejects.toMatchObject({ code: 'NOT_FOUND' });
    });

    it('휴대폰 번호가 아니면 VALIDATION이고 fields에 phone이 있다', async () => {
      // 준비
      const { studio, room } = await setup();

      // 실행
      const result = create(studio.id, input(room.id, { phone: '02-123-4567' }));

      // 확인
      await expect(result).rejects.toMatchObject({
        code: 'VALIDATION',
        fields: { phone: 'VALIDATION' },
      });
    });

    it('14시 칸을 13:00에 신청하면 되고, 13:01에는 BOOKING_CLOSED다', async () => {
      // 준비
      const { db, studio, room } = await setup();
      const other = await insertRoom(db, { studioId: studio.id });
      const at = { date: '2026-12-06', hours: [14] };

      // 실행
      const onTime = await create(studio.id, input(room.id, at), {
        at: fixedClock('2026-12-06 13:00'),
      });
      const late = create(studio.id, input(other.id, at), {
        at: fixedClock('2026-12-06 13:01'),
      });

      // 확인
      expect(onTime.booking.status).toBe('pending_payment');
      await expect(late).rejects.toMatchObject({ code: 'BOOKING_CLOSED' });
    });

    it('영업시간 밖이나 이어지지 않은 시간은 VALIDATION이다', async () => {
      // 준비
      const { studio, room } = await setup();

      // 실행
      const outside = create(studio.id, input(room.id, { hours: [21, 22] }));
      const gap = create(studio.id, input(room.id, { hours: [14, 16] }));

      // 확인
      await expect(outside).rejects.toBeInstanceOf(AppError);
      await expect(outside).rejects.toMatchObject({ code: 'VALIDATION' });
      await expect(gap).rejects.toMatchObject({ code: 'VALIDATION' });
    });
  });

  describe('예약번호가 이미 쓰인 번호와 겹치면', () => {
    const TAKEN = '00000000';

    /** 예약번호용 무작위 4바이트를 처음 몇 번만 0으로 만든다 (번호 00000000) */
    function forceTakenCode(times: number) {
      const original = crypto.getRandomValues.bind(crypto);
      let left = times;
      return vi
        .spyOn(crypto, 'getRandomValues')
        .mockImplementation(<T extends ArrayBufferView | null>(array: T): T => {
          if (array instanceof Uint8Array && array.length === 4 && left > 0) {
            left -= 1;
            array.fill(0);
            return array;
          }
          return original(array as never) as T;
        });
    }

    async function takenCodeSetup() {
      const { db, studio, room } = await setup();
      const [existing] = await db.select().from(bookings).where(eq(bookings.code, TAKEN));
      if (!existing) {
        const other = await insertRoom(db, { studioId: studio.id });
        await insertBooking(db, { studioId: studio.id, roomId: other.id, code: TAKEN });
      }
      return { studio, room };
    }

    afterEach(() => {
      vi.restoreAllMocks();
    });

    it('한 번 겹치면 새 번호로 다시 저장한다', async () => {
      // 준비
      const { studio, room } = await takenCodeSetup();
      forceTakenCode(1);

      // 실행
      const result = await create(studio.id, input(room.id));

      // 확인
      expect(result.booking.code).not.toBe(TAKEN);
      expect((await rowsOf(room.id)).bookings).toHaveLength(1);
    });

    it('세 번 연달아 겹치면 INTERNAL이고 아무것도 저장되지 않는다', async () => {
      // 준비
      const { studio, room } = await takenCodeSetup();
      forceTakenCode(3);

      // 실행
      const result = create(studio.id, input(room.id));

      // 확인
      await expect(result).rejects.toMatchObject({ code: 'INTERNAL' });
      expect(await rowsOf(room.id)).toEqual({ bookings: [], slots: [] });
    });
  });

  describe('봇 검사 설정', () => {
    it('봇 검사 비밀값이 없으면 검사를 건너뛰지 않고 INTERNAL이다', async () => {
      // 실행
      const result = assertHuman(undefined, { token: 'x', ip: null, hostname: 'isoroom.example' });

      // 확인
      await expect(result).rejects.toBeInstanceOf(AppError);
      await expect(result).rejects.toMatchObject({ code: 'INTERNAL' });
    });
  });

  describe('확인 토큰 설정', () => {
    it('토큰 비밀값이 비어 있으면 INTERNAL이고 아무것도 저장하지 않는다', async () => {
      // 준비
      const { studio, room } = await setup();

      // 실행
      const result = createBooking(getDb(env), clock, input(room.id), {
        studioId: studio.id,
        idempotencyKey: crypto.randomUUID(),
        tokenSecret: '',
      });

      // 확인
      await expect(result).rejects.toMatchObject({ code: 'INTERNAL' });
      expect((await rowsOf(room.id)).bookings).toEqual([]);
    });
  });

  describe('자정·월말', () => {
    it('12/31 23:30에 신청한 1/1 10시 예약은 2027-01-01 칸으로 저장된다', async () => {
      // 준비
      const { studio, room } = await setup();

      // 실행
      const { booking } = await create(
        studio.id,
        input(room.id, { date: '2027-01-01', hours: [10] }),
        { at: fixedClock('2026-12-31 23:30') },
      );

      // 확인 (기한 = min(23:30 + 2시간, 1/1 10:00 − 30분) = 1/1 01:30)
      expect(booking.date).toBe('2027-01-01');
      expect(booking.depositDeadlineAt).toBe(fixedClock('2027-01-01 01:30').now());
      const rows = await rowsOf(room.id);
      expect(rows.slots).toMatchObject([{ date: '2027-01-01', hour: 10 }]);
    });
  });
});
