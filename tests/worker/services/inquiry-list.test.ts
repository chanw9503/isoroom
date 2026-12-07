import { fixedClock } from '@shared/time/kst';
import { getDb } from '@worker/db/client';
import { listInquiries } from '@worker/services/inquiry';
import { env } from 'cloudflare:workers';
import { describe, expect, it } from 'vitest';

import { insertBooking, insertInquiry, insertRoom, insertStudio } from '../../support/builders';

// 2026-12-06 13:00 (한국 시간)
const clock = fixedClock('2026-12-06 13:00');
const at = (kst: string) => fixedClock(kst).now();

async function setup() {
  const db = getDb(env);
  const studio = await insertStudio(db);
  const hall = await insertRoom(db, {
    studioId: studio.id,
    name: '아트홀',
    kind: 'hall',
    bookingMode: 'inquiry',
  });
  return { db, studio, hall };
}

describe('사장님 아트홀 문의 목록', () => {
  it('접수된 문의를 최근 접수순으로 방 이름·연락처와 함께 주고, 다른 업체 문의는 뺀다', async () => {
    // 준비
    const { db, studio, hall } = await setup();
    const other = await setup();
    const older = await insertInquiry(db, {
      studioId: studio.id,
      roomId: hall.id,
      createdAt: at('2026-12-05 21:10'),
    });
    const newer = await insertInquiry(db, {
      studioId: studio.id,
      roomId: hall.id,
      createdAt: at('2026-12-06 11:00'),
    });
    await insertInquiry(db, { studioId: other.studio.id, roomId: other.hall.id });

    // 실행
    const list = await listInquiries(db, clock, { studioId: studio.id, status: 'open' });

    // 확인
    expect(list.map((i) => i.id)).toEqual([newer.id, older.id]);
    expect(list[0]).toMatchObject({
      roomName: '아트홀',
      desiredDate: '2026-12-07',
      desiredStartHour: 14,
      desiredEndHour: 16,
      customerName: '홍길동',
      phone: newer.phoneNormalized,
      email: 'guest@example.com',
      status: 'open',
      booking: null,
    });
  });

  it('상태별로 거르고, 승인한 문의에는 만들어진 예약을 붙여 준다', async () => {
    // 준비
    const { db, studio, hall } = await setup();
    await insertInquiry(db, { studioId: studio.id, roomId: hall.id });
    const approved = await insertInquiry(db, {
      studioId: studio.id,
      roomId: hall.id,
      status: 'approved',
    });
    const booking = await insertBooking(db, {
      studioId: studio.id,
      roomId: hall.id,
      date: '2026-12-07',
      hours: [14, 15, 16],
      inquiryId: approved.id,
      depositDeadlineAt: at('2026-12-06 15:00'),
    });
    const rejected = await insertInquiry(db, {
      studioId: studio.id,
      roomId: hall.id,
      status: 'rejected',
      rejectReason: '그날은 공연이 있어요',
    });

    // 실행
    const approvedList = await listInquiries(db, clock, {
      studioId: studio.id,
      status: 'approved',
    });
    const rejectedList = await listInquiries(db, clock, {
      studioId: studio.id,
      status: 'rejected',
    });

    // 확인
    expect(approvedList).toHaveLength(1);
    expect(approvedList[0]?.booking).toMatchObject({
      id: booking.id,
      code: booking.code,
      status: 'pending_payment',
      roomName: '아트홀',
    });
    expect(rejectedList.map((i) => [i.id, i.rejectReason])).toEqual([
      [rejected.id, '그날은 공연이 있어요'],
    ]);
  });

  it('개인정보를 지운 문의는 이름·연락처·이메일 없이 준다', async () => {
    // 준비
    const { db, studio, hall } = await setup();
    await insertInquiry(db, {
      studioId: studio.id,
      roomId: hall.id,
      status: 'rejected',
      customerName: null,
      phoneNormalized: null,
      email: null,
      piiDeletedAt: at('2026-12-06 12:00'),
    });

    // 실행
    const [inquiry] = await listInquiries(db, clock, { studioId: studio.id, status: 'rejected' });

    // 확인
    expect(inquiry).toMatchObject({ customerName: null, phone: null, email: null });
  });
});
