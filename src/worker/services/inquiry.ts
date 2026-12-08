import type { AdminInquiry, ApprovedInquiry } from '@shared/schemas/admin';
import type { InquiryStatus } from '@shared/constants/booking-status';
import { payerName } from '@shared/payer-name';
import { normalizePhone } from '@shared/phone';
import { slotStartAt, type Clock } from '@shared/time/kst';

import type { Db } from '../db/client';
import { AppError } from '../errors/app-error';
import { bookingToken, hashToken } from '../lib/token';
import { changesOf } from '../repositories/batch-result';
import { findBookingByIdWithRoom } from '../repositories/bookings';
import {
  approveInquiryStatements,
  createInquiryStatements,
  findInquiry,
  findInquiriesWithBooking,
  findInquiryByIdempotencyKey,
  rejectInquiryStatements,
} from '../repositories/inquiries';
import { mapDbError } from '../repositories/map-db-error';
import { findActiveRoom } from '../repositories/rooms';
import { findStudio } from '../repositories/studios';
import { toAdminBooking } from './admin-booking';
import { saveWithFreshCode } from './booking-code';
import {
  assertApprovalWindow,
  assertBookingWindow,
  assertValidHours,
  occupiedHours,
  paymentDeadlineAt,
} from './policy';

export type CreateInquiryInput = {
  roomId: string;
  date: string;
  hours: number[];
  purpose: string;
  headcount: number;
  equipmentNote?: string | null;
  name: string;
  phone: string;
  email: string;
};

type InquiryRow = NonNullable<Awaited<ReturnType<typeof findInquiryByIdempotencyKey>>>;

/** 같은 키의 처음 문의와 내용이 같은지 (방·희망 시간·목적·인원·장비·연락처) */
function sameInquiry(row: InquiryRow, input: CreateInquiryInput, phone: string): boolean {
  return (
    row.roomId === input.roomId &&
    row.desiredDate === input.date &&
    row.desiredStartHour === input.hours[0] &&
    row.desiredEndHour === (input.hours.at(-1) ?? -1) + 1 &&
    row.purpose === input.purpose &&
    row.headcount === input.headcount &&
    row.equipmentNote === (input.equipmentNote ?? null) &&
    row.customerName === input.name &&
    row.phoneNormalized === phone &&
    row.email === input.email
  );
}

function replayInquiry(row: InquiryRow, input: CreateInquiryInput, phone: string) {
  if (!sameInquiry(row, input, phone)) throw new AppError('IDEMPOTENCY_MISMATCH');
  return { inquiryId: row.id, replayed: true };
}

/**
 * 아트홀 문의 접수. 문의(open)와 대기 메일만 저장하고 시간은 잡지 않는다.
 * 시간은 사장님이 승인할 때 예약을 만들며 잡는다.
 * 같은 중복 방지 키가 다시 오면 처음 문의를 돌려준다 (문의·메일이 늘지 않음). 내용이 다르면 IDEMPOTENCY_MISMATCH.
 */
export async function createInquiry(
  db: Db,
  clock: Clock,
  input: CreateInquiryInput,
  {
    studioId,
    idempotencyKey,
    customerId,
  }: { studioId: string; idempotencyKey: string; customerId?: string },
): Promise<{ inquiryId: string; replayed: boolean }> {
  const phone = normalizePhone(input.phone);
  if (!phone) throw new AppError('VALIDATION', { phone: 'VALIDATION' });

  const existing = await findInquiryByIdempotencyKey(db, studioId, idempotencyKey);
  if (existing) return replayInquiry(existing, input, phone);

  const room = await findActiveRoom(db, studioId, input.roomId);
  if (!room) throw new AppError('NOT_FOUND');
  if (room.bookingMode !== 'inquiry') throw new AppError('VALIDATION', { roomId: 'VALIDATION' });
  assertValidHours(input.hours, 'inquiry');
  const startHour = input.hours[0] as number;
  assertBookingWindow(input.date, startHour, clock);

  const studio = await findStudio(db, studioId);
  // 이 서버가 맡은 업체가 장부에 없으면 설정 실수다
  if (!studio) throw new AppError('INTERNAL');

  const now = clock.now();
  const inquiryId = crypto.randomUUID();
  try {
    await db.batch(
      createInquiryStatements(db, {
        inquiry: {
          id: inquiryId,
          studioId,
          roomId: room.id,
          desiredDate: input.date,
          desiredStartHour: startHour,
          desiredEndHour: (input.hours.at(-1) as number) + 1,
          purpose: input.purpose,
          headcount: input.headcount,
          equipmentNote: input.equipmentNote ?? null,
          customerName: input.name,
          phoneNormalized: phone,
          email: input.email,
          status: 'open',
          idempotencyKey,
          customerId,
          createdAt: now,
        },
        ownerEmail: studio.ownerEmail,
        now,
      }),
    );
  } catch (error) {
    const mapped = mapDbError(error);
    if (!(mapped instanceof AppError) && mapped.kind === 'inquiry-idempotency-replay') {
      // 같은 키의 문의가 거의 동시에 먼저 저장됐다
      const first = await findInquiryByIdempotencyKey(db, studioId, idempotencyKey);
      if (first) return replayInquiry(first, input, phone);
    }
    throw mapped instanceof AppError ? mapped : new AppError('INTERNAL');
  }
  return { inquiryId, replayed: false };
}

export type ApproveInquiryInput = {
  studioId: string;
  inquiryId: string;
  ownerEmail: string;
  tokenSecret: string;
  date: string;
  hours: number[];
  /** 사장님이 정한 금액(원). 관리자 인증을 통과한 승인 요청만 금액을 받는다 (worker.md 예외) */
  amount: number;
};

/**
 * 아트홀 문의 승인: 접수 상태의 문의를 승인하고 입금 대기 예약(정리 칸 포함)을 만든다.
 * 입금 기한은 승인 시각 기준 (min(승인 + 2시간, 시작 − 30분)). 시작 1시간 전부터는 BOOKING_CLOSED (ADR 0027).
 * 문의가 이미 승인·거절됐으면 INVALID_STATE이고 예약·시간칸은 하나도 남지 않는다.
 */
export async function approveInquiry(
  db: Db,
  clock: Clock,
  input: ApproveInquiryInput,
): Promise<ApprovedInquiry> {
  if (!input.tokenSecret) throw new AppError('INTERNAL');
  const inquiry = await findInquiry(db, input.studioId, input.inquiryId);
  if (!inquiry) throw new AppError('NOT_FOUND');
  const room = await findActiveRoom(db, input.studioId, inquiry.roomId);
  if (!room) throw new AppError('NOT_FOUND');
  assertValidHours(input.hours, 'inquiry');
  const startHour = input.hours[0] as number;
  // 시계는 한 번만 읽는다: 마감 판정과 입금 기한이 같은 순간을 기준으로 해야 기한이 이미 지난 예약이 생기지 않는다
  const now = clock.now();
  assertApprovalWindow(input.date, startHour, { now: () => now });
  // 개인정보를 지운 문의는 더 진행할 수 없다 (접수 상태가 아니게 된 것과 같다)
  if (!inquiry.customerName || !inquiry.phoneNormalized || !inquiry.email) {
    throw new AppError('INVALID_STATE');
  }
  const studio = await findStudio(db, input.studioId);
  // 이 서버가 맡은 업체가 장부에 없으면 설정 실수다
  if (!studio) throw new AppError('INTERNAL');
  const payment = {
    bankName: studio.bankName,
    bankAccount: studio.bankAccount,
    bankHolder: studio.bankHolder,
  };

  const { customerName, phoneNormalized } = inquiry;
  return saveWithFreshCode(async (code) => {
    const id = crypto.randomUUID();
    const booking = {
      id,
      code,
      roomId: room.id,
      date: input.date,
      startHour,
      endHour: (input.hours.at(-1) as number) + 1,
      amount: input.amount,
      payerName: payerName(customerName, code),
      depositDeadlineAt: paymentDeadlineAt(now, slotStartAt(input.date, startHour)),
      tokenHash: await hashToken(await bookingToken(input.tokenSecret, id)),
    };
    const results = await db.batch(
      approveInquiryStatements(db, {
        studioId: input.studioId,
        inquiryId: inquiry.id,
        ownerEmail: input.ownerEmail,
        now,
        booking,
        phone: phoneNormalized,
        slots: occupiedHours(input.hours, 'inquiry'),
      }),
    );
    if (changesOf(results.at(-1)) === 0) throw new AppError('INVALID_STATE');
    const created = await findBookingByIdWithRoom(db, input.studioId, id);
    if (!created) throw new AppError('INTERNAL');
    return { ...toAdminBooking(created.booking, created.roomName, now), payment };
  });
}

/** 아트홀 문의 거절: 접수 상태일 때만. 이유는 손님 안내 메일에 들어간다. */
export async function rejectInquiry(
  db: Db,
  clock: Clock,
  input: { studioId: string; inquiryId: string; ownerEmail: string; reason: string },
): Promise<{ inquiryId: string; status: 'rejected' }> {
  const inquiry = await findInquiry(db, input.studioId, input.inquiryId);
  if (!inquiry) throw new AppError('NOT_FOUND');
  let results: readonly unknown[];
  try {
    results = await db.batch(rejectInquiryStatements(db, { ...input, now: clock.now() }));
  } catch (error) {
    const mapped = mapDbError(error);
    throw mapped instanceof AppError ? mapped : new AppError('INTERNAL');
  }
  if (changesOf(results.at(-1)) === 0) throw new AppError('INVALID_STATE');
  return { inquiryId: inquiry.id, status: 'rejected' };
}

/** 사장님 아트홀 문의 목록 (한 상태, 최근 접수순). 읽기만 하고 판정하지 않는다 */
export async function listInquiries(
  db: Db,
  clock: Clock,
  { studioId, status }: { studioId: string; status: InquiryStatus },
): Promise<AdminInquiry[]> {
  const rows = await findInquiriesWithBooking(db, studioId, status);
  const now = clock.now();
  return rows.map(({ inquiry, roomName, booking }) => ({
    id: inquiry.id,
    roomId: inquiry.roomId,
    roomName,
    desiredDate: inquiry.desiredDate,
    desiredStartHour: inquiry.desiredStartHour,
    desiredEndHour: inquiry.desiredEndHour,
    purpose: inquiry.purpose,
    headcount: inquiry.headcount,
    equipmentNote: inquiry.equipmentNote,
    customerName: inquiry.customerName,
    phone: inquiry.phoneNormalized,
    email: inquiry.email,
    status: inquiry.status,
    rejectReason: inquiry.rejectReason,
    decidedAt: inquiry.decidedAt,
    createdAt: inquiry.createdAt,
    booking: booking ? toAdminBooking(booking, roomName, now) : null,
  }));
}
