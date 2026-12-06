import type { AdminBooking, QuickBookingBody } from '@shared/schemas/admin';
import { isValidKstDate, type Clock } from '@shared/time/kst';

import type { Db } from '../db/client';
import { AppError } from '../errors/app-error';
import {
  cancelStatements,
  confirmStatements,
  findBookingByIdWithRoom,
  findBookingsOfDate,
  quickBookingStatements,
  type BookingRow,
} from '../repositories/bookings';
import { changesOf } from '../repositories/batch-result';
import { mapDbError } from '../repositories/map-db-error';
import { findActiveRoom } from '../repositories/rooms';
import { displayStatus, newBookingCode } from './booking';
import { assertValidHours, occupiedHours, priceOf } from './policy';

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

export type QuickBookingInput = QuickBookingBody;

/** 예약번호가 겹치면 새 번호로 다시 시도하는 횟수 (웹 신청과 같음) */
const CODE_ATTEMPTS = 3;

/**
 * 빠른 예약 입력: 네이버·전화로 받은 예약을 같은 장부에 바로 확정으로 넣는다.
 * 영업시간·이어진 시간·최소 시간은 지키고, 웹 마감(1시간 전)·14일 제한은 적용하지 않는다.
 * 금액은 서버가 방 요금 × 시간으로 정한다. 메일 기록은 없다.
 */
export async function createQuickBooking(
  db: Db,
  clock: Clock,
  input: QuickBookingInput,
  { studioId, ownerEmail }: { studioId: string; ownerEmail: string },
): Promise<AdminBooking> {
  if (!isValidKstDate(input.date)) throw new AppError('VALIDATION', { date: 'VALIDATION' });
  const room = await findActiveRoom(db, studioId, input.roomId);
  if (!room) throw new AppError('NOT_FOUND');
  assertValidHours(input.hours, room.bookingMode);
  const now = clock.now();
  const startHour = input.hours[0] as number;

  for (let attempt = 1; attempt <= CODE_ATTEMPTS; attempt += 1) {
    const booking = {
      id: crypto.randomUUID(),
      code: newBookingCode(),
      studioId,
      roomId: room.id,
      date: input.date,
      startHour,
      endHour: (input.hours.at(-1) as number) + 1,
      status: 'confirmed' as const,
      source: input.source,
      customerName: input.name ?? null,
      amount: priceOf(room.hourlyRate, input.hours.length),
      memo: input.memo ?? null,
      createdAt: now,
      updatedAt: now,
    };
    try {
      await db.batch(
        quickBookingStatements(db, {
          booking,
          slots: occupiedHours(input.hours, room.bookingMode),
          ownerEmail,
          now,
        }),
      );
      return readBack(db, studioId, booking.id, now);
    } catch (error) {
      const mapped = mapDbError(error);
      if (mapped instanceof AppError) throw mapped;
      if (mapped.kind !== 'booking-code-taken') throw new AppError('INTERNAL');
      // 예약번호가 겹침: 새 번호로 다시
    }
  }
  throw new AppError('INTERNAL');
}
