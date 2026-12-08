import type { BookingPublic, BookingView } from '@shared/schemas/booking';
import { payerName } from '@shared/payer-name';
import { normalizePhone } from '@shared/phone';
import { slotStartAt, type Clock } from '@shared/time/kst';

import type { Db } from '../db/client';
import { AppError } from '../errors/app-error';
import { bookingToken, hashToken, tokenMatches } from '../lib/token';
import {
  createBookingStatements,
  findBookingByIdempotencyKey,
  findBookingWithRoom,
  type BookingRow,
} from '../repositories/bookings';
import { mapDbError } from '../repositories/map-db-error';
import { findActiveRoom } from '../repositories/rooms';
import { findStudio } from '../repositories/studios';
import { CODE_ATTEMPTS, newBookingCode } from './booking-code';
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

/** 손님에게 보여줄 상태. 기한 지난 입금 대기는 만료 처리 전이어도 만료로 보여준다 (장부는 고치지 않음). */
export function displayStatus(row: Pick<BookingRow, 'status' | 'depositDeadlineAt'>, now: number) {
  return row.status === 'pending_payment' && isPastDeadline(row.depositDeadlineAt, now)
    ? 'expired'
    : row.status;
}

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
function sameRequest(
  row: BookingRow,
  input: CreateBookingInput,
  phone: string,
  customerId: string | null,
): boolean {
  return (
    row.customerId === customerId &&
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
 * 같은 키로 다시 온 신청: 원래 예약과 같은 토큰을 돌려준다 (ADR 0026). 장부는 고치지 않는다.
 * 내용이 다르면 IDEMPOTENCY_MISMATCH.
 */
async function replay(
  row: BookingRow,
  input: CreateBookingInput,
  phone: string,
  tokenSecret: string,
  now: number,
  customerId: string | null,
): Promise<CreateBookingResult> {
  // 같은 키라도 다른 계정이 보내면 남의 예약(토큰)을 돌려주지 않는다 (ADR 38)
  if (!sameRequest(row, input, phone, customerId)) throw new AppError('IDEMPOTENCY_MISMATCH');
  return {
    booking: toBookingPublic({ ...row, status: displayStatus(row, now) }),
    token: await bookingToken(tokenSecret, row.id),
    replayed: true,
  };
}

/**
 * 손님 예약 신청 (연습실, 바로 예약 방식).
 * 예약 1줄 + 시간칸 + 상태 기록 + 대기 메일을 batch 한 번으로 저장한다. 겹침은 slots PK가 막는다.
 */
export async function createBooking(
  db: Db,
  clock: Clock,
  input: CreateBookingInput,
  {
    studioId,
    idempotencyKey,
    tokenSecret,
    customerId,
  }: { studioId: string; idempotencyKey: string; tokenSecret: string; customerId?: string },
): Promise<CreateBookingResult> {
  // 비밀값이 없으면 설정 실수다. 무작위 토큰으로 대신하지 않는다 (재요청에 같은 링크를 못 줌)
  if (!tokenSecret) throw new AppError('INTERNAL');
  const phone = normalizePhone(input.phone);
  if (!phone) throw new AppError('VALIDATION', { phone: 'VALIDATION' });

  const existing = await findBookingByIdempotencyKey(db, studioId, idempotencyKey);
  if (existing) return replay(existing, input, phone, tokenSecret, clock.now(), customerId ?? null);

  const room = await findActiveRoom(db, studioId, input.roomId);
  if (!room) throw new AppError('NOT_FOUND');
  // 아트홀은 문의 → 승인으로만 예약된다 (POST /api/inquiries)
  if (room.bookingMode !== 'instant') throw new AppError('VALIDATION', { roomId: 'VALIDATION' });
  assertValidHours(input.hours, 'instant');
  const startHour = input.hours[0] as number;
  assertBookingWindow(input.date, startHour, clock);

  const studio = await findStudio(db, studioId);
  // 이 서버가 맡은 업체가 장부에 없으면 설정 실수다 (손님에게 '없음'이 아니라 서버 오류)
  if (!studio) throw new AppError('INTERNAL');

  const now = clock.now();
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
    idempotencyKey,
    customerId: customerId ?? null,
    createdAt: now,
    updatedAt: now,
  };

  for (let attempt = 1; attempt <= CODE_ATTEMPTS; attempt += 1) {
    const code = newBookingCode();
    const id = crypto.randomUUID();
    const token = await bookingToken(tokenSecret, id);
    const booking = {
      ...base,
      id,
      code,
      payerName: payerName(input.name, code),
      tokenHash: await hashToken(token),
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
        if (first) return replay(first, input, phone, tokenSecret, clock.now(), customerId ?? null);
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
  const status = displayStatus(booking, clock.now());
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
