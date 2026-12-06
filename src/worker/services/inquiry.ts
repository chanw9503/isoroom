import type { AdminBooking } from '@shared/schemas/admin';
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
  rejectInquiryStatements,
} from '../repositories/inquiries';
import { mapDbError } from '../repositories/map-db-error';
import { findActiveRoom } from '../repositories/rooms';
import { findStudio } from '../repositories/studios';
import { toAdminBooking } from './admin-booking';
import { newBookingCode } from './booking';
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

/**
 * 아트홀 문의 접수. 문의(open)와 대기 메일만 저장하고 시간은 잡지 않는다.
 * 시간은 사장님이 승인할 때 예약을 만들며 잡는다 (작업 11).
 */
export async function createInquiry(
  db: Db,
  clock: Clock,
  input: CreateInquiryInput,
  { studioId }: { studioId: string },
): Promise<{ inquiryId: string }> {
  const phone = normalizePhone(input.phone);
  if (!phone) throw new AppError('VALIDATION', { phone: 'VALIDATION' });

  const room = await findActiveRoom(db, studioId, input.roomId);
  if (!room) throw new AppError('NOT_FOUND');
  if (room.bookingMode !== 'inquiry') throw new AppError('VALIDATION', { roomId: 'VALIDATION' });
  assertValidHours(input.hours, 'inquiry');
  const startHour = input.hours[0] as number;
  assertBookingWindow(input.date, startHour, clock);

  const studio = await findStudio(db, studioId);
  if (!studio) throw new AppError('NOT_FOUND');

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
          createdAt: now,
        },
        ownerEmail: studio.ownerEmail,
        now,
      }),
    );
  } catch (error) {
    const mapped = mapDbError(error);
    throw mapped instanceof AppError ? mapped : new AppError('INTERNAL');
  }
  return { inquiryId };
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

/** 예약번호가 겹치면 새 번호로 다시 시도하는 횟수 (웹 신청과 같음) */
const CODE_ATTEMPTS = 3;

/**
 * 아트홀 문의 승인: 접수 상태의 문의를 승인하고 입금 대기 예약(정리 칸 포함)을 만든다.
 * 입금 기한은 승인 시각 기준 (min(승인 + 2시간, 시작 − 30분)). 시작 30분 전부터는 BOOKING_CLOSED.
 * 문의가 이미 승인·거절됐으면 INVALID_STATE이고 예약·시간칸은 하나도 남지 않는다.
 */
export async function approveInquiry(
  db: Db,
  clock: Clock,
  input: ApproveInquiryInput,
): Promise<AdminBooking> {
  if (!input.tokenSecret) throw new AppError('INTERNAL');
  const inquiry = await findInquiry(db, input.studioId, input.inquiryId);
  if (!inquiry) throw new AppError('NOT_FOUND');
  const room = await findActiveRoom(db, input.studioId, inquiry.roomId);
  if (!room) throw new AppError('NOT_FOUND');
  assertValidHours(input.hours, 'inquiry');
  const startHour = input.hours[0] as number;
  assertApprovalWindow(input.date, startHour, clock);
  // 개인정보를 지운 문의는 더 진행할 수 없다 (접수 상태가 아니게 된 것과 같다)
  if (!inquiry.customerName || !inquiry.phoneNormalized || !inquiry.email) {
    throw new AppError('INVALID_STATE');
  }

  const now = clock.now();
  for (let attempt = 1; attempt <= CODE_ATTEMPTS; attempt += 1) {
    const id = crypto.randomUUID();
    const code = newBookingCode();
    const booking = {
      id,
      code,
      roomId: room.id,
      date: input.date,
      startHour,
      endHour: (input.hours.at(-1) as number) + 1,
      amount: input.amount,
      payerName: payerName(inquiry.customerName, code),
      depositDeadlineAt: paymentDeadlineAt(now, slotStartAt(input.date, startHour)),
      tokenHash: await hashToken(await bookingToken(input.tokenSecret, id)),
    };
    let results: readonly unknown[];
    try {
      results = await db.batch(
        approveInquiryStatements(db, {
          studioId: input.studioId,
          inquiryId: inquiry.id,
          ownerEmail: input.ownerEmail,
          now,
          booking,
          phone: inquiry.phoneNormalized,
          slots: occupiedHours(input.hours, 'inquiry'),
        }),
      );
    } catch (error) {
      const mapped = mapDbError(error);
      if (mapped instanceof AppError) throw mapped;
      if (mapped.kind !== 'booking-code-taken') throw new AppError('INTERNAL');
      continue; // 예약번호가 겹침: 새 번호로 다시
    }
    if (changesOf(results.at(-1)) === 0) throw new AppError('INVALID_STATE');
    const created = await findBookingByIdWithRoom(db, input.studioId, id);
    if (!created) throw new AppError('INTERNAL');
    return toAdminBooking(created.booking, created.roomName, now);
  }
  throw new AppError('INTERNAL');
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
