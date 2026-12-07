import {
  ADMIN_RANGE_MAX_DAYS,
  type AdminBooking,
  type AdminBookingDetail,
  type QuickBookingBody,
} from '@shared/schemas/admin';
import { payerName } from '@shared/payer-name';
import { normalizePhone } from '@shared/phone';
import { addDays, isValidKstDate, slotStartAt, type Clock } from '@shared/time/kst';

import type { Db } from '../db/client';
import { AppError } from '../errors/app-error';
import {
  cancelStatements,
  confirmStatements,
  findBookingByIdWithRoom,
  findBookingEvents,
  findBookingsInRange,
  findBookingsOfDate,
  findLivePendingBookings,
  quickBookingStatements,
  type BookingRow,
} from '../repositories/bookings';
import { changesOf } from '../repositories/batch-result';
import { mapDbError } from '../repositories/map-db-error';
import { findActiveRoom } from '../repositories/rooms';
import { displayStatus } from './booking';
import { saveWithFreshCode } from './booking-code';
import {
  assertValidHours,
  isPastDeadline,
  occupiedHours,
  paymentDeadlineAt,
  priceOf,
} from './policy';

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

/**
 * 여러 날짜 예약 목록 (PC 주간 표). from~to 둘 다 포함, 최대 ADMIN_RANGE_MAX_DAYS일.
 * 날짜 → 시작 시각순. 판정은 하지 않고 보이는 상태만 계산한다 (기한 지난 입금 대기 → expired).
 */
export async function listBookingsInRange(
  db: Db,
  clock: Clock,
  { studioId, from, to }: { studioId: string; from: string; to: string },
): Promise<AdminBooking[]> {
  if (!isValidKstDate(from)) throw new AppError('VALIDATION', { from: 'VALIDATION' });
  if (!isValidKstDate(to)) throw new AppError('VALIDATION', { to: 'VALIDATION' });
  if (to < from || to > addDays(from, ADMIN_RANGE_MAX_DAYS - 1)) {
    throw new AppError('VALIDATION', { to: 'VALIDATION' });
  }
  const now = clock.now();
  return (await findBookingsInRange(db, studioId, from, to)).map(({ booking, roomName }) =>
    toAdminBooking(booking, roomName, now),
  );
}

/**
 * 입금 대기 목록 (입금 확인 탭): 날짜와 상관없이 기한 전 입금 대기만, 기한 임박순.
 * 기한 조건은 입금 확인(confirmStatements)과 같다: 기한 > 지금.
 */
export async function listPendingBookings(
  db: Db,
  clock: Clock,
  { studioId }: { studioId: string },
): Promise<AdminBooking[]> {
  const now = clock.now();
  return (await findLivePendingBookings(db, studioId, now)).map(({ booking, roomName }) =>
    toAdminBooking(booking, roomName, now),
  );
}

/** 예약 상세: 예약 한 줄 + 상태 이력. 이 업체의 예약이 아니면 NOT_FOUND. */
export async function getBookingDetail(
  db: Db,
  clock: Clock,
  { studioId, bookingId }: { studioId: string; bookingId: string },
): Promise<AdminBookingDetail> {
  const found = await findBookingByIdWithRoom(db, studioId, bookingId);
  if (!found) throw new AppError('NOT_FOUND');
  const events = await findBookingEvents(db, studioId, bookingId);
  return { ...toAdminBooking(found.booking, found.roomName, clock.now()), events };
}

export type QuickBookingInput = QuickBookingBody;

/**
 * 빠른 예약 입력: 네이버·전화로 받은 예약을 같은 장부에 넣는다. 상태가 없으면 확정.
 * 영업시간·이어진 시간·최소 시간은 지키고, 웹 마감(1시간 전)·14일 제한은 적용하지 않는다.
 * 금액은 서버가 방 요금 × 시간으로 정한다. 메일 기록은 없다.
 * 입금 대기면 기한은 손님 신청과 같은 규칙(지금 + 2시간, 늦어도 시작 30분 전)이고,
 * 입금자명은 이름 3자 + 예약번호 뒤 4자리다 (ADR 0027). 이름과 연락처가 꼭 있어야 하고,
 * 같은 번호의 입금 대기가 있으면 PENDING_LIMIT. 기한이 이미 지났으면 BOOKING_CLOSED.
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
  const isPending = input.status === 'pending_payment';
  if (isPending && !input.name) throw new AppError('VALIDATION', { name: 'VALIDATION' });
  // 연락처는 입금 대기면 필수, 확정이면 있을 때만. 있으면 손님 신청처럼 정리해서 저장한다
  const phone = input.phone === undefined ? null : normalizePhone(input.phone);
  if ((isPending || input.phone !== undefined) && !phone) {
    throw new AppError('VALIDATION', { phone: 'VALIDATION' });
  }
  const depositDeadlineAt = isPending
    ? paymentDeadlineAt(now, slotStartAt(input.date, startHour))
    : null;
  if (isPastDeadline(depositDeadlineAt, now)) throw new AppError('BOOKING_CLOSED');

  const slots = occupiedHours(input.hours, room.bookingMode);
  return saveWithFreshCode(async (code) => {
    const booking = {
      id: crypto.randomUUID(),
      code,
      studioId,
      roomId: room.id,
      date: input.date,
      startHour,
      endHour: (input.hours.at(-1) as number) + 1,
      status: isPending ? ('pending_payment' as const) : ('confirmed' as const),
      source: input.source,
      customerName: input.name ?? null,
      phoneNormalized: phone,
      payerName: isPending && input.name ? payerName(input.name, code) : null,
      depositDeadlineAt,
      amount: priceOf(room.hourlyRate, input.hours.length),
      memo: input.memo ?? null,
      createdAt: now,
      updatedAt: now,
    };
    await db.batch(quickBookingStatements(db, { booking, slots, ownerEmail, now }));
    return readBack(db, studioId, booking.id, now);
  });
}
