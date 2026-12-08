import { and, desc, eq, exists, isNotNull, sql } from 'drizzle-orm';

import type { Db } from '../db/client';
import { bookings, inquiries, messages, rooms, slots } from '../db/schema';
import { eventsFor, expireStaleStatements, guestMailsFor } from './bookings';

type NewInquiry = typeof inquiries.$inferInsert & { id: string; studioId: string; email: string };

/** 문의 1줄 + 대기 메일 2건 (손님 접수 안내, 사장님 새 문의). 시간칸은 잡지 않는다. */
export function createInquiryStatements(
  db: Db,
  { inquiry, ownerEmail, now }: { inquiry: NewInquiry; ownerEmail: string; now: number },
) {
  const mail = (recipientRole: 'guest' | 'owner', recipient: string, kind: string) => ({
    id: crypto.randomUUID(),
    studioId: inquiry.studioId,
    inquiryId: inquiry.id,
    channel: 'email' as const,
    recipientRole,
    recipient,
    kind,
    status: 'queued' as const,
    createdAt: now,
  });
  return [
    db.insert(inquiries).values(inquiry),
    db
      .insert(messages)
      .values([
        mail('guest', inquiry.email, 'inquiry_received'),
        mail('owner', ownerEmail, 'owner_new_inquiry'),
      ]),
  ] as const;
}

/** 이 업체에서 이 중복 방지 키로 접수된 문의 (없으면 undefined) */
export async function findInquiryByIdempotencyKey(db: Db, studioId: string, key: string) {
  const [row] = await db
    .select()
    .from(inquiries)
    .where(and(eq(inquiries.studioId, studioId), eq(inquiries.idempotencyKey, key)));
  return row;
}

/** 이 업체의 문의 하나 (없으면 undefined) */
export async function findInquiry(db: Db, studioId: string, inquiryId: string) {
  const [row] = await db
    .select()
    .from(inquiries)
    .where(and(eq(inquiries.studioId, studioId), eq(inquiries.id, inquiryId)));
  return row;
}

/** 이 업체의 한 상태 문의 전부와 방 이름, 승인으로 생긴 예약 (최근 접수순) */
export async function findInquiriesWithBooking(
  db: Db,
  studioId: string,
  status: (typeof inquiries.$inferSelect)['status'],
) {
  return db
    .select({ inquiry: inquiries, roomName: rooms.name, booking: bookings })
    .from(inquiries)
    .innerJoin(rooms, and(eq(rooms.id, inquiries.roomId), eq(rooms.studioId, studioId)))
    .leftJoin(bookings, and(eq(bookings.inquiryId, inquiries.id), eq(bookings.studioId, studioId)))
    .where(and(eq(inquiries.studioId, studioId), eq(inquiries.status, status)))
    .orderBy(desc(inquiries.createdAt), desc(inquiries.id));
}

type Decision = { studioId: string; inquiryId: string; ownerEmail: string; now: number };

function openInquiry({ studioId, inquiryId }: Pick<Decision, 'studioId' | 'inquiryId'>) {
  return and(
    eq(inquiries.id, inquiryId),
    eq(inquiries.studioId, studioId),
    eq(inquiries.status, 'open'),
  );
}

export type ApprovalBooking = {
  id: string;
  code: string;
  roomId: string;
  date: string;
  startHour: number;
  endHour: number;
  amount: number;
  payerName: string;
  depositDeadlineAt: number;
  tokenHash: string;
};

/**
 * 아트홀 문의 승인 batch. 문의가 접수(open) 상태일 때만 예약이 생긴다:
 * 1~4. 부딪치는 기한 지난 입금 대기 만료 (같은 번호 포함). 문의가 접수 상태일 때만.
 * 5. 예약 INSERT … SELECT FROM inquiries WHERE 접수 상태 (손님 정보는 문의에서 가져온다).
 * 6. 시간칸(정리 칸 포함) INSERT … SELECT FROM bookings WHERE 방금 만든 예약 — 예약이 안 생겼으면 칸도 안 생긴다.
 * 7~8. 상태 기록, 손님 입금 안내 메일 (방금 만든 예약에만).
 * 9. 문의 상태 UPDATE (접수 → 승인). 바뀐 줄이 0이면 서비스가 INVALID_STATE.
 * 칸이 겹치면 slots PK가, 같은 번호 입금 대기가 있으면 부분 UNIQUE가 batch 전체를 되돌린다.
 */
export function approveInquiryStatements(
  db: Db,
  input: Decision & {
    booking: ApprovalBooking;
    phone: string;
    slots: { hour: number; isCleanup: boolean }[];
  },
) {
  const { booking, now } = input;
  const created = eq(bookings.id, booking.id);
  const [first, ...rest] = [
    ...expireStaleStatements(db, {
      studioId: input.studioId,
      roomId: booking.roomId,
      date: booking.date,
      hours: input.slots.map((s) => s.hour),
      phone: input.phone,
      now,
      // 승인이 INVALID_STATE로 끝나면 다른 예약도 건드리지 않는다 (새 예약이 생길 때만 만료)
      onlyIf: exists(
        db
          .select({ one: sql`1` })
          .from(inquiries)
          .where(openInquiry(input)),
      ),
    }),
    // 열 순서는 bookings 표와 같아야 한다 (INSERT … SELECT)
    db.insert(bookings).select(
      db
        .select({
          id: sql<string>`${booking.id}`.as('id'),
          studioId: inquiries.studioId,
          roomId: sql<string>`${booking.roomId}`.as('room_id'),
          code: sql<string>`${booking.code}`.as('code'),
          date: sql<string>`${booking.date}`.as('date'),
          startHour: sql<number>`${booking.startHour}`.as('start_hour'),
          endHour: sql<number>`${booking.endHour}`.as('end_hour'),
          status: sql<'pending_payment'>`'pending_payment'`.as('status'),
          source: sql<'web'>`'web'`.as('source'),
          inquiryId: inquiries.id,
          customerName: inquiries.customerName,
          phoneNormalized: inquiries.phoneNormalized,
          email: inquiries.email,
          headcount: inquiries.headcount,
          amount: sql<number>`${booking.amount}`.as('amount'),
          receivedAmount: sql<null>`NULL`.as('received_amount'),
          payerName: sql<string>`${booking.payerName}`.as('payer_name'),
          depositDeadlineAt: sql<number>`${booking.depositDeadlineAt}`.as('deposit_deadline_at'),
          tokenHash: sql<string>`${booking.tokenHash}`.as('token_hash'),
          idempotencyKey: sql<null>`NULL`.as('idempotency_key'),
          memo: sql<null>`NULL`.as('memo'),
          piiDeletedAt: sql<null>`NULL`.as('pii_deleted_at'),
          createdAt: sql<number>`${now}`.as('created_at'),
          updatedAt: sql<number>`${now}`.as('updated_at'),
          // 문의한 손님 계정을 예약에도 잇는다 (ADR 38). 표의 마지막 칸이라 마지막에 둔다
          customerId: inquiries.customerId,
        })
        .from(inquiries)
        .where(openInquiry(input)),
    ),
    ...input.slots.map((s) =>
      // 열 순서는 slots 표와 같아야 한다
      db.insert(slots).select(
        db
          .select({
            roomId: bookings.roomId,
            date: bookings.date,
            hour: sql<number>`${s.hour}`.as('hour'),
            studioId: bookings.studioId,
            bookingId: bookings.id,
            isCleanup: sql<boolean>`${s.isCleanup ? 1 : 0}`.as('is_cleanup'),
          })
          .from(bookings)
          .where(created),
      ),
    ),
    eventsFor(db, created, {
      from: null,
      to: 'pending_payment',
      actor: 'owner',
      actorEmail: input.ownerEmail,
      now,
    }),
    guestMailsFor(db, created, 'inquiry_approved', now),
    db
      .update(inquiries)
      .set({ status: 'approved', decidedAt: now, decidedByEmail: input.ownerEmail })
      .where(openInquiry(input)),
  ];
  // 시간칸 수만큼 문장이 늘어나 배열이 되지만, db.batch는 비어 있지 않은 목록을 받는다
  return [first, ...rest] as const;
}

/**
 * 아트홀 문의 거절 batch: 손님 거절 안내 메일(접수 상태일 때만) → 문의 상태 UPDATE.
 * 바뀐 줄이 0이면 서비스가 INVALID_STATE.
 */
export function rejectInquiryStatements(db: Db, input: Decision & { reason: string }) {
  const { now } = input;
  return [
    db.insert(messages).select(
      db
        .select({
          id: sql<string>`lower(hex(randomblob(16)))`.as('id'),
          studioId: inquiries.studioId,
          bookingId: sql<null>`NULL`.as('booking_id'),
          inquiryId: inquiries.id,
          channel: sql<'email'>`'email'`.as('channel'),
          recipientRole: sql<'guest'>`'guest'`.as('recipient_role'),
          recipient: sql<string>`${inquiries.email}`.as('recipient'),
          kind: sql<string>`'inquiry_rejected'`.as('kind'),
          status: sql<'queued'>`'queued'`.as('status'),
          attempts: sql<number>`0`.as('attempts'),
          lastAttemptAt: sql<null>`NULL`.as('last_attempt_at'),
          sentAt: sql<null>`NULL`.as('sent_at'),
          createdAt: sql<number>`${now}`.as('created_at'),
        })
        .from(inquiries)
        .where(and(openInquiry(input), isNotNull(inquiries.email))),
    ),
    db
      .update(inquiries)
      .set({
        status: 'rejected',
        rejectReason: input.reason,
        decidedAt: now,
        decidedByEmail: input.ownerEmail,
      })
      .where(openInquiry(input)),
  ] as const;
}
