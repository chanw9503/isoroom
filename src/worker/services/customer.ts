import type { Me, MyBookings } from '@shared/schemas/me';
import type { Clock } from '@shared/time/kst';

import type { Db } from '../db/client';
import { AppError } from '../errors/app-error';
import {
  deleteCustomerStatements,
  findBookingsOf,
  findLastBookingOf,
} from '../repositories/customers';
import { bookingToken } from '../lib/token';
import { displayStatus, toBookingPublic } from './booking';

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

/** 이 손님의 예약 목록. 기한 지난 입금 대기는 만료로 보인다 (확인 링크와 같은 판정) */
export async function listMyBookings(
  db: Db,
  clock: Clock,
  {
    studioId,
    customerId,
    tokenSecret,
  }: { studioId: string; customerId: string; tokenSecret: string },
): Promise<MyBookings> {
  if (!tokenSecret) throw new AppError('INTERNAL');
  const rows = await findBookingsOf(db, studioId, customerId);
  const now = clock.now();
  return {
    bookings: await Promise.all(
      rows.map(async ({ booking, roomName }) => ({
        ...toBookingPublic({ ...booking, status: displayStatus(booking, now) }),
        roomName,
        token: await bookingToken(tokenSecret, booking.id),
      })),
    ),
  };
}

/** 회원 탈퇴: 계정·세션을 지우고 예약·문의의 연결만 비운다 */
export async function deleteCustomer(db: Db, customerId: string): Promise<void> {
  await db.batch(deleteCustomerStatements(db, customerId));
}
