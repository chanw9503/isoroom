import { getDb } from '@worker/db/client';
import { bookings, roomMedia, slots } from '@worker/db/schema';
import { AppError } from '@worker/errors/app-error';
import { mapDbError } from '@worker/repositories/map-db-error';
import { env } from 'cloudflare:workers';
import { describe, expect, it } from 'vitest';

import {
  bookingRow,
  insertBooking,
  insertInquiry,
  insertRoom,
  insertStudio,
} from '../../support/builders';

/** 실행이 실패하면 그 에러를 mapDbError로 바꾼 결과, 성공하면 null */
async function mappedFailure(run: () => Promise<unknown>) {
  try {
    await run();
    return null;
  } catch (error) {
    return mapDbError(error);
  }
}

describe('예약 장부 제약', () => {
  describe('같은 시간칸', () => {
    it('같은 방·날짜·시각을 두 번 넣으면 SLOT_TAKEN으로 바뀐다', async () => {
      // 준비
      const db = getDb(env);
      const studio = await insertStudio(db);
      const room = await insertRoom(db, { studioId: studio.id });
      await insertBooking(db, {
        studioId: studio.id,
        roomId: room.id,
        date: '2026-12-07',
        hours: [14],
      });

      // 실행
      const result = await mappedFailure(() =>
        insertBooking(db, {
          studioId: studio.id,
          roomId: room.id,
          date: '2026-12-07',
          hours: [14],
        }),
      );

      // 확인
      expect(result).toEqual(new AppError('SLOT_TAKEN'));
    });

    it('다른 방의 같은 시각은 함께 들어간다', async () => {
      // 준비
      const db = getDb(env);
      const studio = await insertStudio(db);
      const roomA = await insertRoom(db, { studioId: studio.id });
      const roomB = await insertRoom(db, { studioId: studio.id });
      await insertBooking(db, {
        studioId: studio.id,
        roomId: roomA.id,
        date: '2026-12-08',
        hours: [14],
      });

      // 실행
      const result = await mappedFailure(() =>
        insertBooking(db, {
          studioId: studio.id,
          roomId: roomB.id,
          date: '2026-12-08',
          hours: [14],
        }),
      );

      // 확인
      expect(result).toBeNull();
    });

    it('날짜 형식이 틀린 시간칸(2026-12-6)은 장부가 받지 않는다', async () => {
      // 준비
      const db = getDb(env);
      const studio = await insertStudio(db);
      const room = await insertRoom(db, { studioId: studio.id });

      // 실행
      const result = await mappedFailure(() =>
        insertBooking(db, { studioId: studio.id, roomId: room.id, date: '2026-12-6', hours: [14] }),
      );

      // 확인
      expect(result).toEqual(new AppError('INTERNAL'));
    });
  });

  describe('번호당 입금 대기 1건', () => {
    it('같은 번호로 입금 대기가 두 건이면 PENDING_LIMIT으로 바뀐다', async () => {
      // 준비
      const db = getDb(env);
      const studio = await insertStudio(db);
      const room = await insertRoom(db, { studioId: studio.id });
      const phone = '01011112222';
      await insertBooking(db, {
        studioId: studio.id,
        roomId: room.id,
        hours: [10],
        phoneNormalized: phone,
      });

      // 실행
      const result = await mappedFailure(() =>
        insertBooking(db, {
          studioId: studio.id,
          roomId: room.id,
          hours: [12],
          phoneNormalized: phone,
        }),
      );

      // 확인
      expect(result).toEqual(new AppError('PENDING_LIMIT'));
    });

    it.each(['confirmed', 'expired', 'cancelled'] as const)(
      '같은 번호라도 앞 예약이 %s이면 함께 들어간다',
      async (status) => {
        // 준비
        const db = getDb(env);
        const studio = await insertStudio(db);
        const room = await insertRoom(db, { studioId: studio.id });
        const phone = '01033334444';
        await insertBooking(db, {
          studioId: studio.id,
          roomId: room.id,
          hours: [10],
          phoneNormalized: phone,
          status,
        });

        // 실행
        const result = await mappedFailure(() =>
          insertBooking(db, {
            studioId: studio.id,
            roomId: room.id,
            hours: [12],
            phoneNormalized: phone,
          }),
        );

        // 확인
        expect(result).toBeNull();
      },
    );
  });

  describe('중복 신청 방지 키', () => {
    it('같은 키가 다시 오면 에러가 아니라 "이미 있는 예약" 신호로 바뀐다', async () => {
      // 준비
      const db = getDb(env);
      const studio = await insertStudio(db);
      const room = await insertRoom(db, { studioId: studio.id });
      await insertBooking(db, {
        studioId: studio.id,
        roomId: room.id,
        hours: [10],
        idempotencyKey: 'key-1',
      });

      // 실행
      const result = await mappedFailure(() =>
        insertBooking(db, {
          studioId: studio.id,
          roomId: room.id,
          hours: [12],
          idempotencyKey: 'key-1',
        }),
      );

      // 확인
      expect(result).toEqual({ kind: 'idempotency-replay' });
    });

    it('아트홀 문의도 같은 키가 다시 오면 "이미 있는 문의" 신호로 바뀐다', async () => {
      // 준비
      const db = getDb(env);
      const studio = await insertStudio(db);
      const hall = await insertRoom(db, {
        studioId: studio.id,
        kind: 'hall',
        bookingMode: 'inquiry',
      });
      await insertInquiry(db, {
        studioId: studio.id,
        roomId: hall.id,
        idempotencyKey: 'inq-key-1',
      });

      // 실행
      const result = await mappedFailure(() =>
        insertInquiry(db, { studioId: studio.id, roomId: hall.id, idempotencyKey: 'inq-key-1' }),
      );

      // 확인
      expect(result).toEqual({ kind: 'inquiry-idempotency-replay' });
    });

    it('방 사진도 같은 사진 id가 다시 오면 "이미 있는 사진" 신호로 바뀐다', async () => {
      // 준비
      const db = getDb(env);
      const studio = await insertStudio(db);
      const room = await insertRoom(db, { studioId: studio.id });
      const photo = {
        id: crypto.randomUUID(),
        studioId: studio.id,
        roomId: room.id,
        kind: 'photo' as const,
        sortOrder: 0,
        createdAt: 0,
      };
      await db.insert(roomMedia).values({ ...photo, r2Key: `rooms/${room.id}/a-1280.webp` });

      // 실행
      const result = await mappedFailure(() =>
        db.insert(roomMedia).values({ ...photo, r2Key: `rooms/${room.id}/b-1280.webp` }),
      );

      // 확인
      expect(result).toEqual({ kind: 'photo-id-replay' });
    });

    it('방 사진 파일 이름(r2_key)이 겹쳐도 "이미 있는 사진" 신호로 바뀐다', async () => {
      // 준비
      const db = getDb(env);
      const studio = await insertStudio(db);
      const room = await insertRoom(db, { studioId: studio.id });
      const photo = {
        studioId: studio.id,
        roomId: room.id,
        kind: 'photo' as const,
        r2Key: `rooms/${room.id}/same-1280.webp`,
        sortOrder: 0,
        createdAt: 0,
      };
      await db.insert(roomMedia).values({ ...photo, id: crypto.randomUUID() });

      // 실행
      const result = await mappedFailure(() =>
        db.insert(roomMedia).values({ ...photo, id: crypto.randomUUID() }),
      );

      // 확인
      expect(result).toEqual({ kind: 'photo-id-replay' });
    });
  });

  describe('예약번호', () => {
    it('예약번호가 겹치면 "새 번호로 다시" 신호로 바뀐다', async () => {
      // 준비
      const db = getDb(env);
      const studio = await insertStudio(db);
      const room = await insertRoom(db, { studioId: studio.id });
      await insertBooking(db, {
        studioId: studio.id,
        roomId: room.id,
        hours: [10],
        code: '12345678',
      });

      // 실행
      const result = await mappedFailure(() =>
        insertBooking(db, { studioId: studio.id, roomId: room.id, hours: [12], code: '12345678' }),
      );

      // 확인
      expect(result).toEqual({ kind: 'booking-code-taken' });
    });
  });

  describe('한 번에 저장 (batch)', () => {
    it('batch 안 한 문장이 실패하면 앞 문장도 전부 되돌려진다', async () => {
      // 준비
      const db = getDb(env);
      const studio = await insertStudio(db);
      const room = await insertRoom(db, { studioId: studio.id });
      await insertBooking(db, {
        studioId: studio.id,
        roomId: room.id,
        date: '2026-12-09',
        hours: [15],
      });
      const row = bookingRow({
        studioId: studio.id,
        roomId: room.id,
        date: '2026-12-09',
        hours: [14, 15],
      });

      // 실행: 새 예약 저장 → 14시 칸(빈칸) → 15시 칸(이미 참)
      const result = await mappedFailure(() =>
        db.batch([
          db.insert(bookings).values(row),
          db.insert(slots).values({
            studioId: studio.id,
            roomId: room.id,
            date: '2026-12-09',
            hour: 14,
            bookingId: row.id,
          }),
          db.insert(slots).values({
            studioId: studio.id,
            roomId: room.id,
            date: '2026-12-09',
            hour: 15,
            bookingId: row.id,
          }),
        ]),
      );

      // 확인
      expect(result).toEqual(new AppError('SLOT_TAKEN'));
      const saved = await db.select().from(bookings);
      expect(saved.map((b) => b.id)).not.toContain(row.id);
      const fourteen = await db.select().from(slots);
      expect(fourteen.filter((s) => s.date === '2026-12-09').map((s) => s.hour)).toEqual([15]);
    });
  });
});
