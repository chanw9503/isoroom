import { POLICY } from '@shared/constants/policy-defaults';
import type { Availability, SlotState } from '@shared/schemas/availability';
import { addDays, isValidKstDate, todayOf, type Clock, type UtcMs } from '@shared/time/kst';

import type { Db } from '../db/client';
import { AppError } from '../errors/app-error';
import { findActiveRooms } from '../repositories/rooms';
import { findSlotsOfDate } from '../repositories/slots';
import { isPastDeadline } from './policy';

type SlotRow = Awaited<ReturnType<typeof findSlotsOfDate>>[number];

/** 칸 하나의 상태. 기한 지난 입금 대기는 빈칸으로 본다 (조회는 장부를 고치지 않는다, worker.md). */
function stateOf(slot: SlotRow, now: UtcMs): SlotState {
  if (slot.status === 'pending_payment') {
    if (isPastDeadline(slot.depositDeadlineAt, now)) return 'free';
    return slot.isCleanup ? 'booked' : 'pending';
  }
  return 'booked';
}

/** 날짜 하나의 방 × 시각별 상태. 오늘 포함 14일 밖이거나 없는 날짜는 VALIDATION. */
export async function getAvailability(
  db: Db,
  clock: Clock,
  { studioId, date }: { studioId: string; date: string },
): Promise<Availability> {
  const today = todayOf(clock);
  const lastDay = addDays(today, POLICY.bookingWindowDays - 1);
  if (!isValidKstDate(date) || date < today || date > lastDay) {
    throw new AppError('VALIDATION', { date: 'VALIDATION' });
  }

  const [rooms, taken] = await Promise.all([
    findActiveRooms(db, studioId),
    findSlotsOfDate(db, studioId, date),
  ]);
  const now = clock.now();
  const stateByKey = new Map(taken.map((s) => [`${s.roomId}:${s.hour}`, stateOf(s, now)]));

  return {
    date,
    rooms: rooms.map((room) => ({
      roomId: room.id,
      hours: Array.from({ length: POLICY.closeHour - POLICY.openHour }, (_, i) => {
        const hour = POLICY.openHour + i;
        return { hour, state: stateByKey.get(`${room.id}:${hour}`) ?? 'free' };
      }),
    })),
  };
}
