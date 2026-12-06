import { fixedClock, minutes } from '@shared/time/kst';
import { getDb } from '@worker/db/client';
import { bookings, slots } from '@worker/db/schema';
import { AppError } from '@worker/errors/app-error';
import { getAvailability } from '@worker/services/availability';
import { env } from 'cloudflare:workers';
import { eq } from 'drizzle-orm';
import { describe, expect, it } from 'vitest';

import { insertBooking, insertRoom, insertStudio } from '../../support/builders';

// 2026-12-06 13:00 (한국 시간). 신청 가능 날짜는 12/06 ~ 12/19
const clock = fixedClock('2026-12-06 13:00');
const DATE = '2026-12-07';

/** 방 하나의 시각별 상태 */
async function hoursOf(studioId: string, roomId: string, date = DATE) {
  const result = await getAvailability(getDb(env), clock, { studioId, date });
  const room = result.rooms.find((r) => r.roomId === roomId);
  return Object.fromEntries((room?.hours ?? []).map((h) => [h.hour, h.state]));
}

describe('빈 시간 조회', () => {
  describe('예약이 없는 날', () => {
    it('10시 칸부터 21시 칸까지 모두 free다', async () => {
      // 준비
      const db = getDb(env);
      const studio = await insertStudio(db);
      const room = await insertRoom(db, { studioId: studio.id });

      // 실행
      const result = await getAvailability(db, clock, { studioId: studio.id, date: DATE });

      // 확인
      expect(result.date).toBe(DATE);
      expect(result.rooms).toHaveLength(1);
      expect(result.rooms[0]).toEqual({
        roomId: room.id,
        hours: [10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21].map((hour) => ({
          hour,
          state: 'free',
        })),
      });
    });
  });

  describe('예약이 있는 날', () => {
    it('입금 대기 칸은 pending, 확정 칸은 booked다', async () => {
      // 준비
      const db = getDb(env);
      const studio = await insertStudio(db);
      const room = await insertRoom(db, { studioId: studio.id });
      await insertBooking(db, { studioId: studio.id, roomId: room.id, date: DATE, hours: [14] });
      await insertBooking(db, {
        studioId: studio.id,
        roomId: room.id,
        date: DATE,
        hours: [16, 17],
        status: 'confirmed',
      });

      // 실행
      const hours = await hoursOf(studio.id, room.id);

      // 확인
      expect(hours).toMatchObject({
        13: 'free',
        14: 'pending',
        15: 'free',
        16: 'booked',
        17: 'booked',
        18: 'free',
      });
    });

    it('기한 지난 입금 대기 칸은 free이고 장부의 상태는 그대로다', async () => {
      // 준비
      const db = getDb(env);
      const studio = await insertStudio(db);
      const room = await insertRoom(db, { studioId: studio.id });
      const late = await insertBooking(db, {
        studioId: studio.id,
        roomId: room.id,
        date: DATE,
        hours: [11],
        depositDeadlineAt: clock.now() - minutes(1),
      });

      // 실행
      const hours = await hoursOf(studio.id, room.id);

      // 확인
      expect(hours[11]).toBe('free');
      const [row] = await db.select().from(bookings).where(eq(bookings.id, late.id));
      expect(row?.status).toBe('pending_payment');
      const kept = await db.select().from(slots).where(eq(slots.bookingId, late.id));
      expect(kept).toHaveLength(1);
    });

    it('입금 기한이 바로 지금이면 그 칸은 free다 (기한 시각부터 만료로 본다)', async () => {
      // 준비
      const db = getDb(env);
      const studio = await insertStudio(db);
      const room = await insertRoom(db, { studioId: studio.id });
      await insertBooking(db, {
        studioId: studio.id,
        roomId: room.id,
        date: DATE,
        hours: [12],
        depositDeadlineAt: clock.now(),
      });

      // 실행
      const hours = await hoursOf(studio.id, room.id);

      // 확인
      expect(hours[12]).toBe('free');
    });

    it('아트홀 정리 칸은 booked다', async () => {
      // 준비
      const db = getDb(env);
      const studio = await insertStudio(db);
      const hall = await insertRoom(db, {
        studioId: studio.id,
        kind: 'hall',
        bookingMode: 'inquiry',
      });
      const booking = await insertBooking(db, {
        studioId: studio.id,
        roomId: hall.id,
        date: DATE,
        hours: [14, 15],
        source: 'web',
      });
      await db.insert(slots).values({
        studioId: studio.id,
        roomId: hall.id,
        date: DATE,
        hour: 16,
        bookingId: booking.id,
        isCleanup: true,
      });

      // 실행
      const hours = await hoursOf(studio.id, hall.id);

      // 확인
      expect(hours).toMatchObject({ 14: 'pending', 15: 'pending', 16: 'booked', 17: 'free' });
    });

    it('다른 업체의 방과 예약은 보이지 않는다', async () => {
      // 준비
      const db = getDb(env);
      const studio = await insertStudio(db);
      const other = await insertStudio(db);
      const otherRoom = await insertRoom(db, { studioId: other.id });
      await insertRoom(db, { studioId: studio.id });

      // 실행
      const result = await getAvailability(db, clock, { studioId: studio.id, date: DATE });

      // 확인
      expect(result.rooms.map((r) => r.roomId)).not.toContain(otherRoom.id);
    });
  });

  describe('조회할 수 없는 날짜', () => {
    it.each([
      ['어제', '2026-12-05'],
      ['14일 밖', '2026-12-20'],
      ['형식이 틀림', '2026-12-7'],
      ['없는 날짜', '2026-02-30'],
    ])('%s(%s)는 VALIDATION이다', async (_label, date) => {
      // 준비
      const db = getDb(env);
      const studio = await insertStudio(db);

      // 실행
      const result = getAvailability(db, clock, { studioId: studio.id, date });

      // 확인
      await expect(result).rejects.toBeInstanceOf(AppError);
      await expect(result).rejects.toMatchObject({ code: 'VALIDATION' });
    });

    it('오늘 포함 14번째 날(2026-12-19)은 조회된다', async () => {
      // 준비
      const db = getDb(env);
      const studio = await insertStudio(db);
      await insertRoom(db, { studioId: studio.id });

      // 실행
      const result = await getAvailability(db, clock, {
        studioId: studio.id,
        date: '2026-12-19',
      });

      // 확인
      expect(result.rooms).toHaveLength(1);
    });
  });
});
