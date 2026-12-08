import type { Me, MyBookings } from '@shared/schemas/me';

import type { Db } from '../db/client';
import {
  deleteCustomerStatements,
  findBookingsOf,
  findLastBookingOf,
} from '../repositories/customers';
import { toBookingPublic } from './booking';

/** 로그인한 손님과, 예약 폼에 미리 채울 가장 최근 예약 값 */
export async function getMe(
  db: Db,
  studioId: string,
  customer: { id: string; email: string },
): Promise<Me> {
  const last = await findLastBookingOf(db, studioId, customer.id);
  const lastGuest =
    last?.name && last.phone && last.email
      ? { name: last.name, phone: last.phone, email: last.email }
      : null;
  return { email: customer.email, lastGuest };
}

/** 이 손님의 예약 목록 */
export async function listMyBookings(
  db: Db,
  studioId: string,
  customerId: string,
): Promise<MyBookings> {
  const rows = await findBookingsOf(db, studioId, customerId);
  return {
    bookings: rows.map(({ booking, roomName }) => ({ ...toBookingPublic(booking), roomName })),
  };
}

/** 회원 탈퇴: 계정·세션을 지우고 예약·문의의 연결만 비운다 */
export async function deleteCustomer(db: Db, customerId: string): Promise<void> {
  await db.batch(deleteCustomerStatements(db, customerId));
}
