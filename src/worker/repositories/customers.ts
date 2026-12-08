import { and, desc, eq, isNull } from 'drizzle-orm';

import type { Db } from '../db/client';
import { bookings, inquiries, rooms, users } from '../db/schema';

/** 이 손님의 가장 최근 예약 (개인정보를 지우지 않은 것) */
export async function findLastBookingOf(db: Db, studioId: string, customerId: string) {
  const [row] = await db
    .select({
      name: bookings.customerName,
      phone: bookings.phoneNormalized,
      email: bookings.email,
    })
    .from(bookings)
    .where(
      and(
        eq(bookings.studioId, studioId),
        eq(bookings.customerId, customerId),
        isNull(bookings.piiDeletedAt),
      ),
    )
    .orderBy(desc(bookings.createdAt))
    .limit(1);
  return row;
}

/** 이 손님의 예약 전부와 방 이름 (날짜가 늦은 것부터) */
export async function findBookingsOf(db: Db, studioId: string, customerId: string) {
  return db
    .select({ booking: bookings, roomName: rooms.name })
    .from(bookings)
    .innerJoin(rooms, and(eq(rooms.id, bookings.roomId), eq(rooms.studioId, studioId)))
    .where(and(eq(bookings.studioId, studioId), eq(bookings.customerId, customerId)))
    .orderBy(desc(bookings.date), desc(bookings.startHour));
}

/**
 * 손님 계정 지우기 (탈퇴). 예약·문의는 법정 보관 기간 동안 남기고 연결만 비운 뒤 계정을 지운다.
 * 세션·로그인 방법은 계정을 지우면 함께 지워진다 (ON DELETE CASCADE). 한 batch라 중간에 멈추지 않는다.
 * 예약·문의의 연결은 업체와 상관없이 모두 비운다 (계정이 업체에 묶이지 않음, ADR 38).
 */
export function deleteCustomerStatements(db: Db, customerId: string) {
  return [
    db.update(bookings).set({ customerId: null }).where(eq(bookings.customerId, customerId)),
    db.update(inquiries).set({ customerId: null }).where(eq(inquiries.customerId, customerId)),
    db.delete(users).where(eq(users.id, customerId)),
  ] as const;
}
