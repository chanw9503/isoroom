import { and, eq, inArray, isNotNull, lte, or, sql } from 'drizzle-orm';

import type { Db } from '../db/client';
import { bookingEvents, bookings, messages, rooms, slots, studios } from '../db/schema';

type NewBooking = typeof bookings.$inferInsert;
export type BookingRow = typeof bookings.$inferSelect;

export async function findStudio(db: Db, studioId: string) {
  const [studio] = await db.select().from(studios).where(eq(studios.id, studioId));
  return studio;
}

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

/** 같은 키로 다시 온 신청에 새 토큰을 준다 (원문 토큰은 저장하지 않으므로). 조건부 한 문장. */
export async function replaceTokenHash(
  db: Db,
  {
    id,
    idempotencyKey,
    tokenHash,
    now,
  }: { id: string; idempotencyKey: string; tokenHash: string; now: number },
): Promise<boolean> {
  const result = await db
    .update(bookings)
    .set({ tokenHash, updatedAt: now })
    .where(and(eq(bookings.id, id), eq(bookings.idempotencyKey, idempotencyKey)));
  return result.meta.changes === 1;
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
 * 웹 신청 하나를 저장하는 batch 문장들. 순서가 중요하다 (worker.md "상태 전환", "만료").
 *
 * 1~4. 기한 지난 입금 대기 중 (신청 칸을 잡고 있거나 같은 번호인) 것을 만료시킨다.
 *      batch 안에서는 앞 문장 결과로 분기할 수 없어, 대상 조건을 각 문장의 WHERE에 넣는다.
 *      기록 → 만료 메일 → 상태 변경 → 칸 풀기 순서. 상태를 바꾼 뒤에는 "기한 지난 입금 대기"로 찾을 수 없으므로
 *      칸 풀기는 "만료됐는데 칸을 가진 예약"으로 찾는다 (만료 예약은 칸을 갖지 않는다는 규칙).
 *      만료 메일(booking_expired)은 5분 자동 만료와 같은 종류이고, 같은 메일 두 번 기록은 UNIQUE가 막는다.
 * 5~8. 새 예약, 시간칸, 상태 기록, 대기 메일 2건.
 * 한 칸이라도 겹치면 slots PK가 막고 batch 전체가 되돌려진다.
 */
export function createBookingStatements(db: Db, input: CreateStatementsInput) {
  const { booking, now } = input;
  // 신청 칸을 잡고 있거나 같은 번호인 이 업체의 예약 (상태 조건은 문장마다 붙인다)
  const holdsRequestedSlot = inArray(
    bookings.id,
    db
      .select({ id: slots.bookingId })
      .from(slots)
      .where(
        and(
          eq(slots.roomId, booking.roomId),
          eq(slots.date, booking.date),
          inArray(
            slots.hour,
            input.slots.map((s) => s.hour),
          ),
        ),
      ),
  );
  const conflicting = and(
    eq(bookings.studioId, booking.studioId),
    or(eq(bookings.phoneNormalized, input.phoneNormalized), holdsRequestedSlot),
  );
  const stalePending = and(
    eq(bookings.status, 'pending_payment'),
    lte(bookings.depositDeadlineAt, now),
    conflicting,
  );

  return [
    db.insert(bookingEvents).select(
      db
        .select({
          // 자동 증가 번호: NULL을 넣으면 SQLite가 다음 번호를 준다
          id: sql<number>`NULL`.as('id'),
          studioId: bookings.studioId,
          bookingId: bookings.id,
          fromStatus: sql<string>`'pending_payment'`.as('from_status'),
          toStatus: sql<string>`'expired'`.as('to_status'),
          actor: sql<'system'>`'system'`.as('actor'),
          actorEmail: sql<null>`NULL`.as('actor_email'),
          memo: sql<null>`NULL`.as('memo'),
          createdAt: sql<number>`${now}`.as('created_at'),
        })
        .from(bookings)
        .where(stalePending),
    ),
    db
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
            kind: sql<string>`'booking_expired'`.as('kind'),
            status: sql<'queued'>`'queued'`.as('status'),
            attempts: sql<number>`0`.as('attempts'),
            lastAttemptAt: sql<null>`NULL`.as('last_attempt_at'),
            sentAt: sql<null>`NULL`.as('sent_at'),
            createdAt: sql<number>`${now}`.as('created_at'),
          })
          .from(bookings)
          .where(and(stalePending, isNotNull(bookings.email))),
      )
      .onConflictDoNothing(),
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
