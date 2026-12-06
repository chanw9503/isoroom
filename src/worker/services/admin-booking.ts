import type { AdminBooking } from '@shared/schemas/admin';
import { isValidKstDate, type Clock } from '@shared/time/kst';

import type { Db } from '../db/client';
import { AppError } from '../errors/app-error';
import {
  cancelStatements,
  confirmStatements,
  findBookingByIdWithRoom,
  findBookingsOfDate,
  type BookingRow,
} from '../repositories/bookings';
import { changesOf } from '../repositories/batch-result';
import { mapDbError } from '../repositories/map-db-error';
import { displayStatus } from './booking';

type OwnerActionInput = { studioId: string; bookingId: string; ownerEmail: string };

export function toAdminBooking(row: BookingRow, roomName: string, now: number): AdminBooking {
  return {
    id: row.id,
    code: row.code,
    roomId: row.roomId,
    roomName,
    date: row.date,
    startHour: row.startHour,
    endHour: row.endHour,
    // POC 코드는 앞 4개 상태만 만든다 (data-model.md)
    status: displayStatus(row, now) as AdminBooking['status'],
    source: row.source,
    customerName: row.customerName,
    phone: row.phoneNormalized,
    email: row.email,
    payerName: row.payerName,
    headcount: row.headcount,
    amount: row.amount,
    depositDeadlineAt: row.depositDeadlineAt,
    memo: row.memo,
    createdAt: row.createdAt,
  };
}

async function readBack(db: Db, studioId: string, bookingId: string, now: number) {
  const found = await findBookingByIdWithRoom(db, studioId, bookingId);
  if (!found) throw new AppError('INTERNAL');
  return toAdminBooking(found.booking, found.roomName, now);
}

/**
 * 상태 전환 공통: 대상이 이 업체에 없으면 NOT_FOUND. 조건부 문장 batch를 한 번 보내고,
 * 상태 UPDATE(마지막 문장)가 바꾼 줄이 0이면 INVALID_STATE ("읽고 확인한 뒤 쓰기"를 하지 않는다).
 */
async function transition(
  db: Db,
  clock: Clock,
  input: OwnerActionInput,
  statements: typeof confirmStatements | typeof cancelStatements,
): Promise<AdminBooking> {
  const exists = await findBookingByIdWithRoom(db, input.studioId, input.bookingId);
  if (!exists) throw new AppError('NOT_FOUND');
  const now = clock.now();
  let results: readonly unknown[];
  try {
    results = await db.batch(statements(db, { ...input, now }));
  } catch (error) {
    const mapped = mapDbError(error);
    throw mapped instanceof AppError ? mapped : new AppError('INTERNAL');
  }
  if (changesOf(results.at(-1)) === 0) throw new AppError('INVALID_STATE');
  return readBack(db, input.studioId, input.bookingId, now);
}

/** 입금 확인: 입금 대기이고 기한 전일 때만 확정 (worker.md). 기한이 지났으면 INVALID_STATE. */
export function confirmBooking(db: Db, clock: Clock, input: OwnerActionInput) {
  return transition(db, clock, input, confirmStatements);
}

/** 취소: 입금 대기·확정만. 시간칸을 풀어 바로 다시 예약할 수 있게 한다. */
export function cancelBooking(db: Db, clock: Clock, input: OwnerActionInput) {
  return transition(db, clock, input, cancelStatements);
}

/** 그날 예약 목록. 입금 대기(기한 전)를 기한 임박순으로 맨 위에, 나머지는 시작 시각순. */
export async function listBookings(
  db: Db,
  clock: Clock,
  { studioId, date }: { studioId: string; date: string },
): Promise<AdminBooking[]> {
  if (!isValidKstDate(date)) throw new AppError('VALIDATION', { date: 'VALIDATION' });
  const now = clock.now();
  const rows = (await findBookingsOfDate(db, studioId, date)).map(({ booking, roomName }) =>
    toAdminBooking(booking, roomName, now),
  );
  const pending = rows
    .filter((b) => b.status === 'pending_payment')
    .sort((a, b) => (a.depositDeadlineAt ?? 0) - (b.depositDeadlineAt ?? 0));
  return [...pending, ...rows.filter((b) => b.status !== 'pending_payment')];
}
