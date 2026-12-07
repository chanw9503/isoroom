import { and, asc, eq, gt, gte, inArray, isNotNull, lte, or, sql, type SQL } from 'drizzle-orm';

import type { BookingStatus } from '@shared/constants/booking-status';
import type { QUICK_STATUSES } from '@shared/schemas/admin';

import type { Db } from '../db/client';
import { bookingEvents, bookings, messages, rooms, slots } from '../db/schema';

type NewBooking = typeof bookings.$inferInsert;
export type BookingRow = typeof bookings.$inferSelect;

/** 예약번호로 예약과 방 이름 (이 업체 것만) */
export async function findBookingWithRoom(db: Db, studioId: string, code: string) {
  const [row] = await db
    .select({ booking: bookings, roomName: rooms.name })
    .from(bookings)
    .innerJoin(rooms, eq(rooms.id, bookings.roomId))
    .where(and(eq(bookings.studioId, studioId), eq(bookings.code, code)));
  return row;
}

export async function findBookingByIdempotencyKey(db: Db, studioId: string, key: string) {
  const [row] = await db
    .select()
    .from(bookings)
    .where(and(eq(bookings.studioId, studioId), eq(bookings.idempotencyKey, key)));
  return row;
}

/** 조건(where)에 맞는 예약마다 상태 기록 한 줄. 앞 문장 결과로 분기할 수 없는 batch에서 "바뀔 예약에만" 기록하려고 쓴다. */
export function eventsFor(
  db: Db,
  where: SQL | undefined,
  e: {
    from: BookingStatus | null | 'current';
    to: BookingStatus;
    actor: 'guest' | 'owner' | 'system';
    actorEmail?: string | null;
    now: number;
  },
) {
  return db.insert(bookingEvents).select(
    db
      .select({
        // 자동 증가 번호: NULL을 넣으면 SQLite가 다음 번호를 준다
        id: sql<number>`NULL`.as('id'),
        studioId: bookings.studioId,
        bookingId: bookings.id,
        fromStatus:
          e.from === 'current'
            ? sql<string>`${bookings.status}`.as('from_status')
            : sql<string | null>`${e.from}`.as('from_status'),
        toStatus: sql<string>`${e.to}`.as('to_status'),
        actor: sql<typeof e.actor>`${e.actor}`.as('actor'),
        actorEmail: sql<string | null>`${e.actorEmail ?? null}`.as('actor_email'),
        memo: sql<null>`NULL`.as('memo'),
        createdAt: sql<number>`${e.now}`.as('created_at'),
      })
      .from(bookings)
      .where(where),
  );
}

/** 조건에 맞고 이메일이 있는 예약마다 손님 메일 "대기" 한 건. 같은 예약·종류는 UNIQUE가 한 번만 받는다. */
export function guestMailsFor(db: Db, where: SQL | undefined, kind: string, now: number) {
  return db
    .insert(messages)
    .select(
      db
        .select({
          id: sql<string>`lower(hex(randomblob(16)))`.as('id'),
          studioId: bookings.studioId,
          bookingId: bookings.id,
          inquiryId: sql<null>`NULL`.as('inquiry_id'),
          channel: sql<'email'>`'email'`.as('channel'),
          recipientRole: sql<'guest'>`'guest'`.as('recipient_role'),
          recipient: sql<string>`${bookings.email}`.as('recipient'),
          kind: sql<string>`${kind}`.as('kind'),
          status: sql<'queued'>`'queued'`.as('status'),
          attempts: sql<number>`0`.as('attempts'),
          lastAttemptAt: sql<null>`NULL`.as('last_attempt_at'),
          sentAt: sql<null>`NULL`.as('sent_at'),
          createdAt: sql<number>`${now}`.as('created_at'),
        })
        .from(bookings)
        .where(and(where, isNotNull(bookings.email))),
    )
    .onConflictDoNothing();
}

export type CreateStatementsInput = {
  booking: NewBooking & { id: string; studioId: string; roomId: string; date: string };
  slots: { hour: number; isCleanup: boolean }[];
  phoneNormalized: string;
  guestEmail: string;
  ownerEmail: string;
  now: number;
};

/**
 * 기한 지난 입금 대기 중 새 예약과 부딪치는 것(요청 칸을 잡고 있거나, phone이 있으면 같은 번호)을 만료시키는 batch 문장들.
 * batch 안에서는 앞 문장 결과로 분기할 수 없어, 대상 조건을 각 문장의 WHERE에 넣는다.
 * 기록 → 만료 메일 → 상태 변경 → 칸 풀기 순서. 상태를 바꾼 뒤에는 "기한 지난 입금 대기"로 찾을 수 없으므로
 * 칸 풀기는 "만료됐는데 칸을 가진 예약"으로 찾는다 (만료 예약은 칸을 갖지 않는다는 규칙).
 * 만료 메일(booking_expired)은 5분 자동 만료와 같은 종류이고, 같은 메일 두 번 기록은 UNIQUE가 막는다.
 */
export function expireStaleStatements(
  db: Db,
  input: {
    studioId: string;
    roomId: string;
    date: string;
    hours: number[];
    phone: string | null;
    now: number;
    /** 새 예약이 실제로 생길 때만 만료시키는 추가 조건 (문의 승인: 문의가 접수 상태일 때만) */
    onlyIf?: SQL;
  },
) {
  const { now } = input;
  const holdsRequestedSlot = inArray(
    bookings.id,
    db
      .select({ id: slots.bookingId })
      .from(slots)
      .where(
        and(
          eq(slots.roomId, input.roomId),
          eq(slots.date, input.date),
          inArray(slots.hour, input.hours),
        ),
      ),
  );
  const conflicting = and(
    eq(bookings.studioId, input.studioId),
    input.onlyIf,
    input.phone === null
      ? holdsRequestedSlot
      : or(eq(bookings.phoneNormalized, input.phone), holdsRequestedSlot),
  );
  const stalePending = and(
    eq(bookings.status, 'pending_payment'),
    lte(bookings.depositDeadlineAt, now),
    conflicting,
  );
  return [
    eventsFor(db, stalePending, { from: 'pending_payment', to: 'expired', actor: 'system', now }),
    guestMailsFor(db, stalePending, 'booking_expired', now),
    db.update(bookings).set({ status: 'expired', updatedAt: now }).where(stalePending),
    // 만료된 예약은 칸을 갖지 않는다: 방금 만료된 예약의 칸(다른 시각 포함)을 모두 푼다
    db.delete(slots).where(
      inArray(
        slots.bookingId,
        db
          .select({ id: bookings.id })
          .from(bookings)
          .where(and(eq(bookings.status, 'expired'), conflicting)),
      ),
    ),
  ] as const;
}

/**
 * 웹 신청 하나를 저장하는 batch 문장들 (worker.md "상태 전환", "만료").
 * 1~4. 부딪치는 기한 지난 입금 대기 만료 (expireStaleStatements).
 * 5~8. 새 예약, 시간칸, 상태 기록, 대기 메일 2건.
 * 한 칸이라도 겹치면 slots PK가 막고 batch 전체가 되돌려진다.
 */
export function createBookingStatements(db: Db, input: CreateStatementsInput) {
  const { booking, now } = input;
  return [
    ...expireStaleStatements(db, {
      studioId: booking.studioId,
      roomId: booking.roomId,
      date: booking.date,
      hours: input.slots.map((s) => s.hour),
      phone: input.phoneNormalized,
      now,
    }),
    db.insert(bookings).values(booking),
    db.insert(slots).values(
      input.slots.map((s) => ({
        studioId: booking.studioId,
        roomId: booking.roomId,
        date: booking.date,
        hour: s.hour,
        bookingId: booking.id,
        isCleanup: s.isCleanup,
      })),
    ),
    db.insert(bookingEvents).values({
      studioId: booking.studioId,
      bookingId: booking.id,
      fromStatus: null,
      toStatus: 'pending_payment',
      actor: 'guest',
      createdAt: now,
    }),
    db.insert(messages).values([
      {
        id: crypto.randomUUID(),
        studioId: booking.studioId,
        bookingId: booking.id,
        channel: 'email',
        recipientRole: 'guest',
        recipient: input.guestEmail,
        kind: 'booking_received',
        status: 'queued',
        createdAt: now,
      },
      {
        id: crypto.randomUUID(),
        studioId: booking.studioId,
        bookingId: booking.id,
        channel: 'email',
        recipientRole: 'owner',
        recipient: input.ownerEmail,
        kind: 'owner_new_booking',
        status: 'queued',
        createdAt: now,
      },
    ]),
  ] as const;
}

/** 이 업체의 예약 하나와 방 이름 (id로) */
export async function findBookingByIdWithRoom(db: Db, studioId: string, id: string) {
  const [row] = await db
    .select({ booking: bookings, roomName: rooms.name })
    .from(bookings)
    .innerJoin(rooms, eq(rooms.id, bookings.roomId))
    .where(and(eq(bookings.studioId, studioId), eq(bookings.id, id)));
  return row;
}

/** 이 업체의 그날 예약 전부와 방 이름 (시작 시각순) */
export async function findBookingsOfDate(db: Db, studioId: string, date: string) {
  return db
    .select({ booking: bookings, roomName: rooms.name })
    .from(bookings)
    .innerJoin(rooms, eq(rooms.id, bookings.roomId))
    .where(and(eq(bookings.studioId, studioId), eq(bookings.date, date)))
    .orderBy(asc(bookings.startHour), asc(rooms.sortOrder), asc(bookings.createdAt));
}

/** 이 업체의 from~to(둘 다 포함) 예약 전부와 방 이름 (날짜 → 시작 시각순) */
export async function findBookingsInRange(db: Db, studioId: string, from: string, to: string) {
  return db
    .select({ booking: bookings, roomName: rooms.name })
    .from(bookings)
    .innerJoin(rooms, eq(rooms.id, bookings.roomId))
    .where(and(eq(bookings.studioId, studioId), gte(bookings.date, from), lte(bookings.date, to)))
    .orderBy(
      asc(bookings.date),
      asc(bookings.startHour),
      asc(rooms.sortOrder),
      asc(bookings.createdAt),
    );
}

/** 이 업체의 기한 전 입금 대기 전부와 방 이름 (날짜 상관없이, 기한 임박순) */
export async function findLivePendingBookings(db: Db, studioId: string, now: number) {
  return db
    .select({ booking: bookings, roomName: rooms.name })
    .from(bookings)
    .innerJoin(rooms, eq(rooms.id, bookings.roomId))
    .where(
      and(
        eq(bookings.studioId, studioId),
        eq(bookings.status, 'pending_payment'),
        gt(bookings.depositDeadlineAt, now),
      ),
    )
    .orderBy(asc(bookings.depositDeadlineAt), asc(bookings.createdAt));
}

/** 예약 하나의 상태 이력 (오래된 것부터) */
export async function findBookingEvents(db: Db, studioId: string, bookingId: string) {
  return db
    .select({
      fromStatus: bookingEvents.fromStatus,
      toStatus: bookingEvents.toStatus,
      actor: bookingEvents.actor,
      createdAt: bookingEvents.createdAt,
    })
    .from(bookingEvents)
    .where(and(eq(bookingEvents.studioId, studioId), eq(bookingEvents.bookingId, bookingId)))
    .orderBy(asc(bookingEvents.id));
}

type OwnerAction = { studioId: string; bookingId: string; ownerEmail: string; now: number };

/**
 * 입금 확인: 입금 대기이고 기한 전(`deposit_deadline_at > now`)일 때만 확정한다.
 * 기록 → 확정 메일 → 상태 변경 순서 (모두 같은 조건). 마지막 UPDATE가 바꾼 줄이 0이면 서비스가 INVALID_STATE.
 */
export function confirmStatements(db: Db, { studioId, bookingId, ownerEmail, now }: OwnerAction) {
  const target = and(
    eq(bookings.id, bookingId),
    eq(bookings.studioId, studioId),
    eq(bookings.status, 'pending_payment'),
    gt(bookings.depositDeadlineAt, now),
  );
  return [
    eventsFor(db, target, {
      from: 'pending_payment',
      to: 'confirmed',
      actor: 'owner',
      actorEmail: ownerEmail,
      now,
    }),
    guestMailsFor(db, target, 'booking_confirmed', now),
    db.update(bookings).set({ status: 'confirmed', updatedAt: now }).where(target),
  ] as const;
}

/**
 * 취소: 확정, 또는 기한 전 입금 대기일 때만. 기록 → 취소 메일 → 시간칸 풀기 → 상태 변경 (모두 같은 조건).
 * 마지막 UPDATE가 바꾼 줄이 0이면 서비스가 INVALID_STATE.
 */
export function cancelStatements(db: Db, { studioId, bookingId, ownerEmail, now }: OwnerAction) {
  // 기한 지난 입금 대기는 취소하지 않는다: 사장님 화면에 이미 만료로 보이고, 자동 만료가 만료 안내를 보낸다
  const target = and(
    eq(bookings.id, bookingId),
    eq(bookings.studioId, studioId),
    or(
      eq(bookings.status, 'confirmed'),
      and(eq(bookings.status, 'pending_payment'), gt(bookings.depositDeadlineAt, now)),
    ),
  );
  return [
    eventsFor(db, target, {
      from: 'current',
      to: 'cancelled',
      actor: 'owner',
      actorEmail: ownerEmail,
      now,
    }),
    guestMailsFor(db, target, 'booking_cancelled', now),
    db
      .delete(slots)
      .where(inArray(slots.bookingId, db.select({ id: bookings.id }).from(bookings).where(target))),
    db.update(bookings).set({ status: 'cancelled', updatedAt: now }).where(target),
  ] as const;
}

/**
 * 사장님 빠른 입력 (네이버·전화 등): 확정 또는 입금 대기. 부딪치는 칸이나 같은 번호의
 * 기한 지난 입금 대기는 만료시키고, 예약·시간칸·상태 기록을 저장한다. 메일 기록은 없다. 겹침은 slots PK가 막는다.
 */
export function quickBookingStatements(
  db: Db,
  input: {
    booking: NewBooking & {
      id: string;
      studioId: string;
      roomId: string;
      date: string;
      status: (typeof QUICK_STATUSES)[number];
    };
    slots: { hour: number; isCleanup: boolean }[];
    ownerEmail: string;
    now: number;
  },
) {
  const { booking, now } = input;
  return [
    ...expireStaleStatements(db, {
      studioId: booking.studioId,
      roomId: booking.roomId,
      date: booking.date,
      hours: input.slots.map((s) => s.hour),
      // 입금 대기는 같은 번호의 기한 지난 대기도 정리한다 (그래야 대기 1건 제한에 걸리지 않는다)
      phone: booking.status === 'pending_payment' ? (booking.phoneNormalized ?? null) : null,
      now,
    }),
    db.insert(bookings).values(booking),
    db.insert(slots).values(
      input.slots.map((s) => ({
        studioId: booking.studioId,
        roomId: booking.roomId,
        date: booking.date,
        hour: s.hour,
        bookingId: booking.id,
        isCleanup: s.isCleanup,
      })),
    ),
    db.insert(bookingEvents).values({
      studioId: booking.studioId,
      bookingId: booking.id,
      fromStatus: null,
      toStatus: booking.status,
      actor: 'owner',
      actorEmail: input.ownerEmail,
      createdAt: now,
    }),
  ] as const;
}

/** 이 업체의 기한이 지난 입금 대기 id (오래된 기한부터, 한 번에 limit건까지) */
export async function findStalePendingIds(
  db: Db,
  { studioId, now, limit }: { studioId: string; now: number; limit: number },
) {
  const rows = await db
    .select({ id: bookings.id })
    .from(bookings)
    .where(
      and(
        eq(bookings.studioId, studioId),
        eq(bookings.status, 'pending_payment'),
        lte(bookings.depositDeadlineAt, now),
      ),
    )
    .orderBy(asc(bookings.depositDeadlineAt), asc(bookings.id))
    .limit(limit);
  return rows.map((r) => r.id);
}

/**
 * 자동 만료 한 건: 아직 입금 대기이고 기한이 지났을 때만 (`deposit_deadline_at <= now`).
 * 기록 → 만료 메일 → 시간칸 풀기 → 상태 변경 (모두 같은 조건). 그 사이 사장님이 확인했으면 아무것도 바뀌지 않는다.
 * 마지막 UPDATE가 바꾼 줄 수가 실제 만료 건수다.
 */
export function expireOneStatements(
  db: Db,
  { studioId, bookingId, now }: { studioId: string; bookingId: string; now: number },
) {
  const target = and(
    eq(bookings.studioId, studioId),
    eq(bookings.id, bookingId),
    eq(bookings.status, 'pending_payment'),
    lte(bookings.depositDeadlineAt, now),
  );
  return [
    eventsFor(db, target, { from: 'pending_payment', to: 'expired', actor: 'system', now }),
    guestMailsFor(db, target, 'booking_expired', now),
    db
      .delete(slots)
      .where(inArray(slots.bookingId, db.select({ id: bookings.id }).from(bookings).where(target))),
    db.update(bookings).set({ status: 'expired', updatedAt: now }).where(target),
  ] as const;
}
