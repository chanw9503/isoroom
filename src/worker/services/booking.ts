import type { BookingPublic, BookingView } from '@shared/schemas/booking';
import { payerName } from '@shared/payer-name';
import { normalizePhone } from '@shared/phone';
import { slotStartAt, type Clock } from '@shared/time/kst';

import type { Db } from '../db/client';
import { AppError } from '../errors/app-error';
import { hashToken, newToken, tokenMatches } from '../lib/token';
import {
  createBookingStatements,
  findBookingByIdempotencyKey,
  findBookingWithRoom,
  replaceTokenHash,
  type BookingRow,
} from '../repositories/bookings';
import { mapDbError } from '../repositories/map-db-error';
import { findActiveRoom } from '../repositories/rooms';
import { findStudio } from '../repositories/studios';
import {
  assertBookingWindow,
  assertValidHours,
  isPastDeadline,
  occupiedHours,
  paymentDeadlineAt,
  priceOf,
} from './policy';

/** 손님 웹 신청. 금액·기한은 받지 않는다 (서버가 정함). */
export type CreateBookingInput = {
  roomId: string;
  date: string;
  hours: number[];
  name: string;
  phone: string;
  email: string;
  headcount: number;
};

export type CreateBookingResult = { booking: BookingPublic; token: string; replayed: boolean };

/** 예약번호가 겹치면 새 번호로 다시 시도하는 횟수 (계획: 최대 3번) */
const CODE_ATTEMPTS = 3;

function newBookingCode(): string {
  const [n] = crypto.getRandomValues(new Uint32Array(1));
  return String((n ?? 0) % 100_000_000).padStart(8, '0');
}

type PublicFields = Pick<
  BookingRow,
  | 'code'
  | 'roomId'
  | 'date'
  | 'startHour'
  | 'endHour'
  | 'status'
  | 'headcount'
  | 'amount'
  | 'payerName'
  | 'depositDeadlineAt'
>;

export function toBookingPublic(row: PublicFields): BookingPublic {
  return {
    code: row.code,
    roomId: row.roomId,
    date: row.date,
    startHour: row.startHour,
    endHour: row.endHour,
    // POC 코드는 앞 4개 상태만 만든다 (data-model.md). 그 밖의 값은 장부 CHECK가 허용해도 여기 오지 않는다.
    status: row.status as BookingPublic['status'],
    headcount: row.headcount,
    amount: row.amount,
    payerName: row.payerName,
    depositDeadlineAt: row.depositDeadlineAt,
  };
}

/** 같은 키의 원래 신청과 내용이 같은지 (방·시간·연락처·인원) */
function sameRequest(row: BookingRow, input: CreateBookingInput, phone: string): boolean {
  return (
    row.roomId === input.roomId &&
    row.date === input.date &&
    row.startHour === input.hours[0] &&
    row.endHour === (input.hours.at(-1) ?? -1) + 1 &&
    row.customerName === input.name &&
    row.phoneNormalized === phone &&
    row.email === input.email &&
    row.headcount === input.headcount
  );
}

/**
 * 같은 키로 다시 온 신청: 원래 예약을 돌려준다. 토큰 원문은 저장하지 않으므로 새 토큰을 발급한다
 * (이전 토큰은 더 이상 열리지 않는다). 내용이 다르면 IDEMPOTENCY_MISMATCH.
 */
async function replay(
  db: Db,
  clock: Clock,
  row: BookingRow,
  input: CreateBookingInput,
  phone: string,
): Promise<CreateBookingResult> {
  if (!sameRequest(row, input, phone)) throw new AppError('IDEMPOTENCY_MISMATCH');
  const token = newToken();
  const tokenHash = await hashToken(token);
  if (!row.idempotencyKey) throw new AppError('INTERNAL');
  const replaced = await replaceTokenHash(db, {
    id: row.id,
    idempotencyKey: row.idempotencyKey,
    tokenHash,
    now: clock.now(),
  });
  if (!replaced) throw new AppError('INTERNAL');
  return { booking: toBookingPublic(row), token, replayed: true };
}

/**
 * 손님 예약 신청 (연습실, 바로 예약 방식).
 * 예약 1줄 + 시간칸 + 상태 기록 + 대기 메일을 batch 한 번으로 저장한다. 겹침은 slots PK가 막는다.
 */
export async function createBooking(
  db: Db,
  clock: Clock,
  input: CreateBookingInput,
  { studioId, idempotencyKey }: { studioId: string; idempotencyKey: string },
): Promise<CreateBookingResult> {
  const phone = normalizePhone(input.phone);
  if (!phone) throw new AppError('VALIDATION', { phone: 'VALIDATION' });

  const existing = await findBookingByIdempotencyKey(db, studioId, idempotencyKey);
  if (existing) return replay(db, clock, existing, input, phone);

  const room = await findActiveRoom(db, studioId, input.roomId);
  if (!room) throw new AppError('NOT_FOUND');
  // 아트홀은 문의 → 승인으로만 예약된다 (POST /api/inquiries)
  if (room.bookingMode !== 'instant') throw new AppError('VALIDATION', { roomId: 'VALIDATION' });
  assertValidHours(input.hours, 'instant');
  const startHour = input.hours[0] as number;
  assertBookingWindow(input.date, startHour, clock);

  const studio = await findStudio(db, studioId);
  if (!studio) throw new AppError('NOT_FOUND');

  const now = clock.now();
  const token = newToken();
  const tokenHash = await hashToken(token);
  const base = {
    studioId,
    roomId: room.id,
    date: input.date,
    startHour,
    endHour: (input.hours.at(-1) as number) + 1,
    status: 'pending_payment' as const,
    source: 'web' as const,
    customerName: input.name,
    phoneNormalized: phone,
    email: input.email,
    headcount: input.headcount,
    amount: priceOf(room.hourlyRate, input.hours.length),
    depositDeadlineAt: paymentDeadlineAt(now, slotStartAt(input.date, startHour)),
    tokenHash,
    idempotencyKey,
    createdAt: now,
    updatedAt: now,
  };

  for (let attempt = 1; attempt <= CODE_ATTEMPTS; attempt += 1) {
    const code = newBookingCode();
    const booking = {
      ...base,
      id: crypto.randomUUID(),
      code,
      payerName: payerName(input.name, code),
    };
    try {
      await db.batch(
        createBookingStatements(db, {
          booking,
          slots: occupiedHours(input.hours, 'instant'),
          phoneNormalized: phone,
          guestEmail: input.email,
          ownerEmail: studio.ownerEmail,
          now,
        }),
      );
      return { booking: toBookingPublic(booking), token, replayed: false };
    } catch (error) {
      const mapped = mapDbError(error);
      if (mapped instanceof AppError || mapped.kind === 'idempotency-replay') {
        // 같은 키의 신청이 거의 동시에 먼저 저장됐을 수 있다. 그때는 SQLite가 키 UNIQUE보다
        // 번호·칸 제약 위반을 먼저 알릴 수 있으므로, 실패 이유와 상관없이 같은 키의 예약부터 찾는다.
        const first = await findBookingByIdempotencyKey(db, studioId, idempotencyKey);
        if (first) return replay(db, clock, first, input, phone);
        throw mapped instanceof AppError ? mapped : new AppError('INTERNAL');
      }
      // booking-code-taken: 새 번호로 다시
    }
  }
  throw new AppError('INTERNAL');
}

/**
 * 손님 확인 페이지. 토큰이 없거나 틀리면 예약이 있어도 NOT_FOUND (있는지 알려주지 않는다).
 * 입금 안내는 입금 대기일 때만, 도어락 안내는 확정일 때만 준다.
 */
export async function getBookingForGuest(
  db: Db,
  clock: Clock,
  { studioId, code, token }: { studioId: string; code: string; token: string | undefined },
): Promise<BookingView> {
  const found = await findBookingWithRoom(db, studioId, code);
  const studio = found ? await findStudio(db, studioId) : undefined;
  const hash = found?.booking.tokenHash;
  if (!found || !studio || !hash || !token || !(await tokenMatches(token, hash))) {
    throw new AppError('NOT_FOUND');
  }
  const { booking, roomName } = found;
  // 기한 지난 입금 대기는 만료 처리 전이어도 만료로 보여준다 (빈 시간 조회와 같은 기준, 장부는 고치지 않음)
  const lapsed =
    booking.status === 'pending_payment' && isPastDeadline(booking.depositDeadlineAt, clock.now());
  const status = lapsed ? 'expired' : booking.status;
  return {
    ...toBookingPublic({ ...booking, status }),
    roomName,
    payment:
      status === 'pending_payment'
        ? {
            bankName: studio.bankName,
            bankAccount: studio.bankAccount,
            bankHolder: studio.bankHolder,
          }
        : null,
    doorGuide: status === 'confirmed' ? studio.doorGuide : null,
  };
}
