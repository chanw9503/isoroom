import { fixedClock, minutes } from '@shared/time/kst';
import { getDb } from '@worker/db/client';
import { bookingToken, hashToken } from '@worker/lib/token';
import { getBookingForGuest } from '@worker/services/booking';
import { env } from 'cloudflare:workers';
import { describe, expect, it } from 'vitest';

import { insertBooking, insertRoom, insertStudio } from '../../support/builders';

const clock = fixedClock('2026-12-06 13:00');

async function bookingDueAt(depositDeadlineAt: number) {
  const db = getDb(env);
  const studio = await insertStudio(db);
  const room = await insertRoom(db, { studioId: studio.id });
  const id = crypto.randomUUID();
  const token = await bookingToken('s', id);
  const booking = await insertBooking(db, {
    id,
    studioId: studio.id,
    roomId: room.id,
    tokenHash: await hashToken(token),
    depositDeadlineAt,
  });
  return { db, studio, booking, token };
}

describe('손님 확인 화면의 입금 기한', () => {
  it('기한이 바로 지금이면 만료로 보여주고 입금 안내가 없다', async () => {
    // 준비
    const { db, studio, booking, token } = await bookingDueAt(clock.now());

    // 실행
    const view = await getBookingForGuest(db, clock, {
      studioId: studio.id,
      code: booking.code,
      token,
    });

    // 확인
    expect(view.status).toBe('expired');
    expect(view.payment).toBeNull();
  });

  it('기한이 1분 남았으면 입금 대기와 입금 안내를 보여준다', async () => {
    // 준비
    const { db, studio, booking, token } = await bookingDueAt(clock.now() + minutes(1));

    // 실행
    const view = await getBookingForGuest(db, clock, {
      studioId: studio.id,
      code: booking.code,
      token,
    });

    // 확인
    expect(view.status).toBe('pending_payment');
    expect(view.payment).not.toBeNull();
  });
});
