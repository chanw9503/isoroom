import { fixedClock } from '@shared/time/kst';
import { getDb } from '@worker/db/client';
import {
  confirmBooking,
  getBookingDetail,
  listBookingsInRange,
} from '@worker/services/admin-booking';
import { env } from 'cloudflare:workers';
import { describe, expect, it } from 'vitest';

import { insertBooking, insertRoom, insertStudio } from '../../support/builders';

// 2026-12-06 13:00 (한국 시간). builders의 기본 예약은 이 시각에 만들어져 기한이 15:00이다
const clock = fixedClock('2026-12-06 13:00');

async function setup() {
  const db = getDb(env);
  const studio = await insertStudio(db);
  const room = await insertRoom(db, { studioId: studio.id, name: '피아노 1' });
  return { db, studio, room };
}

describe('사장님 여러 날짜 예약 목록', () => {
  it('from~to 안의 예약만 날짜·시작 시각순으로 주고, 다른 업체 예약은 뺀다', async () => {
    // 준비
    const { db, studio, room } = await setup();
    const other = await setup();
    const before = await insertBooking(db, {
      studioId: studio.id,
      roomId: room.id,
      date: '2026-12-06',
    });
    const lateDay8 = await insertBooking(db, {
      studioId: studio.id,
      roomId: room.id,
      date: '2026-12-08',
      hours: [19],
    });
    const day7 = await insertBooking(db, {
      studioId: studio.id,
      roomId: room.id,
      date: '2026-12-07',
    });
    const earlyDay8 = await insertBooking(db, {
      studioId: studio.id,
      roomId: room.id,
      date: '2026-12-08',
      hours: [10],
    });
    const after = await insertBooking(db, {
      studioId: studio.id,
      roomId: room.id,
      date: '2026-12-14',
    });
    await insertBooking(db, {
      studioId: other.studio.id,
      roomId: other.room.id,
      date: '2026-12-07',
    });

    // 실행
    const list = await listBookingsInRange(db, clock, {
      studioId: studio.id,
      from: '2026-12-07',
      to: '2026-12-13',
    });

    // 확인
    expect(list.map((b) => b.id)).toEqual([day7.id, earlyDay8.id, lateDay8.id]);
    expect(list.map((b) => b.id)).not.toContain(before.id);
    expect(list.map((b) => b.id)).not.toContain(after.id);
    expect(list[0]).toMatchObject({ roomName: '피아노 1', date: '2026-12-07' });
  });

  it('to가 from보다 앞이면 VALIDATION이다', async () => {
    // 준비
    const { db, studio } = await setup();

    // 실행
    const result = listBookingsInRange(db, clock, {
      studioId: studio.id,
      from: '2026-12-10',
      to: '2026-12-09',
    });

    // 확인
    await expect(result).rejects.toMatchObject({ code: 'VALIDATION' });
  });

  it('14일을 넘으면 VALIDATION이고, 딱 14일은 받는다', async () => {
    // 준비
    const { db, studio } = await setup();

    // 실행
    const [tooLong, exact] = await Promise.allSettled([
      listBookingsInRange(db, clock, { studioId: studio.id, from: '2026-12-07', to: '2026-12-21' }),
      listBookingsInRange(db, clock, { studioId: studio.id, from: '2026-12-07', to: '2026-12-20' }),
    ]);

    // 확인
    expect(tooLong).toMatchObject({ status: 'rejected', reason: { code: 'VALIDATION' } });
    expect(exact).toEqual({ status: 'fulfilled', value: [] });
  });

  it('없는 날짜(2월 30일)면 VALIDATION이다', async () => {
    // 준비
    const { db, studio } = await setup();

    // 실행
    const result = listBookingsInRange(db, clock, {
      studioId: studio.id,
      from: '2027-02-27',
      to: '2027-02-30',
    });

    // 확인
    await expect(result).rejects.toMatchObject({ code: 'VALIDATION' });
  });
});

describe('사장님 예약 상세', () => {
  it('예약과 상태 이력을 시간순으로 준다', async () => {
    // 준비: 신청(이력 없이 넣은 예약) → 사장님 입금 확인
    const { db, studio, room } = await setup();
    const booking = await insertBooking(db, { studioId: studio.id, roomId: room.id });
    await confirmBooking(db, clock, {
      studioId: studio.id,
      bookingId: booking.id,
      ownerEmail: 'owner@example.com',
    });

    // 실행
    const detail = await getBookingDetail(db, clock, {
      studioId: studio.id,
      bookingId: booking.id,
    });

    // 확인
    expect(detail).toMatchObject({ id: booking.id, status: 'confirmed', roomName: '피아노 1' });
    expect(detail.events).toEqual([
      {
        fromStatus: 'pending_payment',
        toStatus: 'confirmed',
        actor: 'owner',
        createdAt: clock.now(),
      },
    ]);
  });

  it('기한 지난 입금 대기는 만료 처리 전이어도 expired로 보인다', async () => {
    // 준비: 기한 15:00, 지금 16:00
    const { db, studio, room } = await setup();
    const booking = await insertBooking(db, { studioId: studio.id, roomId: room.id });

    // 실행
    const detail = await getBookingDetail(db, fixedClock('2026-12-06 16:00'), {
      studioId: studio.id,
      bookingId: booking.id,
    });

    // 확인
    expect(detail.status).toBe('expired');
  });

  it('다른 업체의 예약이면 NOT_FOUND다', async () => {
    // 준비
    const mine = await setup();
    const other = await setup();
    const booking = await insertBooking(other.db, {
      studioId: other.studio.id,
      roomId: other.room.id,
    });

    // 실행
    const result = getBookingDetail(mine.db, clock, {
      studioId: mine.studio.id,
      bookingId: booking.id,
    });

    // 확인
    await expect(result).rejects.toMatchObject({ code: 'NOT_FOUND' });
  });
});
