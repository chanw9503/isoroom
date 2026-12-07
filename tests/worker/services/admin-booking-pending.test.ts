import { fixedClock } from '@shared/time/kst';
import { getDb } from '@worker/db/client';
import { listPendingBookings } from '@worker/services/admin-booking';
import { env } from 'cloudflare:workers';
import { describe, expect, it } from 'vitest';

import { insertBooking, insertRoom, insertStudio } from '../../support/builders';

// 2026-12-06 13:00 (한국 시간)
const clock = fixedClock('2026-12-06 13:00');
const at = (kst: string) => fixedClock(kst).now();

async function setup() {
  const db = getDb(env);
  const studio = await insertStudio(db);
  const room = await insertRoom(db, { studioId: studio.id, name: '피아노 1' });
  return { db, studio, room };
}

describe('사장님 입금 대기 목록', () => {
  it('날짜와 상관없이 기한 전 입금 대기만, 기한 임박순으로 준다', async () => {
    // 준비: 이용 날짜와 기한 순서를 일부러 엇갈리게
    const { db, studio, room } = await setup();
    const farDateSoonDeadline = await insertBooking(db, {
      studioId: studio.id,
      roomId: room.id,
      date: '2026-12-19',
      depositDeadlineAt: at('2026-12-06 13:20'),
    });
    const nearDateLateDeadline = await insertBooking(db, {
      studioId: studio.id,
      roomId: room.id,
      date: '2026-12-07',
      depositDeadlineAt: at('2026-12-06 15:00'),
    });
    const middle = await insertBooking(db, {
      studioId: studio.id,
      roomId: room.id,
      date: '2026-12-10',
      depositDeadlineAt: at('2026-12-06 14:00'),
    });

    // 실행
    const list = await listPendingBookings(db, clock, { studioId: studio.id });

    // 확인
    expect(list.map((b) => b.id)).toEqual([
      farDateSoonDeadline.id,
      middle.id,
      nearDateLateDeadline.id,
    ]);
    expect(list[0]).toMatchObject({ status: 'pending_payment', roomName: '피아노 1' });
  });

  it('기한 지난 입금 대기, 확정, 취소, 만료, 다른 업체 예약은 목록에 없다', async () => {
    // 준비
    const { db, studio, room } = await setup();
    const other = await setup();
    const live = await insertBooking(db, { studioId: studio.id, roomId: room.id, hours: [10] });
    await insertBooking(db, {
      studioId: studio.id,
      roomId: room.id,
      hours: [11],
      depositDeadlineAt: at('2026-12-06 13:00'),
    });
    await insertBooking(db, {
      studioId: studio.id,
      roomId: room.id,
      hours: [12],
      status: 'confirmed',
    });
    await insertBooking(db, {
      studioId: studio.id,
      roomId: room.id,
      date: '2026-12-08',
      status: 'cancelled',
    });
    await insertBooking(db, {
      studioId: studio.id,
      roomId: room.id,
      date: '2026-12-09',
      status: 'expired',
    });
    await insertBooking(db, { studioId: other.studio.id, roomId: other.room.id });

    // 실행
    const list = await listPendingBookings(db, clock, { studioId: studio.id });

    // 확인: 기한이 딱 지금인 건은 이미 지난 것으로 본다 (입금 확인도 기한 > 지금일 때만 된다)
    expect(list.map((b) => b.id)).toEqual([live.id]);
  });

  it('입금 대기가 없으면 빈 목록이다', async () => {
    // 준비
    const { db, studio } = await setup();

    // 실행
    const list = await listPendingBookings(db, clock, { studioId: studio.id });

    // 확인
    expect(list).toEqual([]);
  });
});
