import { normalizePhone } from '@shared/phone';
import type { Clock } from '@shared/time/kst';

import type { Db } from '../db/client';
import { AppError } from '../errors/app-error';
import { createInquiryStatements } from '../repositories/inquiries';
import { mapDbError } from '../repositories/map-db-error';
import { findActiveRoom } from '../repositories/rooms';
import { findStudio } from '../repositories/studios';
import { assertBookingWindow, assertValidHours } from './policy';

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
