/**
 * 테스트 데이터 만들기. 테스트마다 그 안에서 만들고, 다른 테스트의 데이터에 기대지 않는다 (testing.md).
 * id는 매번 새로 만들어 같은 파일의 다른 테스트와 겹치지 않게 한다.
 */
import type { Db } from '@worker/db/client';
import { POLICY } from '@shared/constants/policy-defaults';
import { fixedClock, minutes } from '@shared/time/kst';
import { bookings, inquiries, rooms, slots, studios } from '@worker/db/schema';

type NewBooking = typeof bookings.$inferInsert;

let seq = 0;
const next = () => (seq += 1);
/** 고정 시각. 장부의 *_at 칸을 채울 때만 쓴다. */
const AT = fixedClock('2026-12-06 13:00').now();

export async function insertStudio(db: Db, over: Partial<typeof studios.$inferInsert> = {}) {
  const row = {
    id: `studio-${next()}`,
    name: '리앙 스튜디오',
    address: '서울 어딘가 1',
    bankName: '샘플은행',
    bankAccount: '000-000-000000',
    bankHolder: '샘플',
    doorGuide: '도어락 0000',
    ownerPhone: '01000000000',
    ownerEmail: 'owner@example.com',
    floorLayout: { width: 20, depth: 12, doors: [] },
    createdAt: AT,
    updatedAt: AT,
    ...over,
  };
  await db.insert(studios).values(row);
  return row;
}

export async function insertRoom(
  db: Db,
  over: Partial<typeof rooms.$inferInsert> & { studioId: string },
) {
  const row = {
    id: `room-${next()}`,
    name: '연습실',
    kind: 'practice' as const,
    bookingMode: 'instant' as const,
    capacity: 4,
    hourlyRate: 8000,
    layout3d: { x: 0, z: 0, width: 3, depth: 3 },
    sortOrder: 0,
    createdAt: AT,
    updatedAt: AT,
    ...over,
  };
  await db.insert(rooms).values(row);
  return row;
}

type BookingInput = Partial<NewBooking> & {
  studioId: string;
  roomId: string;
  /** 잡을 시각들. 기본 [14] */
  hours?: number[];
};

/** 저장하지 않고 예약 한 줄만 만든다. 기본은 웹 신청, 입금 대기. */
export function bookingRow({ hours = [14], ...over }: BookingInput): NewBooking {
  const n = next();
  return {
    id: `booking-${n}`,
    code: String(10_000_000 + n),
    date: '2026-12-07',
    startHour: hours[0] ?? 14,
    endHour: (hours[hours.length - 1] ?? 14) + 1,
    status: 'pending_payment',
    source: 'web',
    customerName: '홍길동',
    phoneNormalized: `0109${String(n).padStart(7, '0')}`,
    email: 'guest@example.com',
    amount: 8000 * hours.length,
    payerName: '홍길동0000',
    depositDeadlineAt: AT + minutes(POLICY.paymentWindowMinutes),
    tokenHash: 'hash',
    createdAt: AT,
    updatedAt: AT,
    ...over,
  };
}

/** 예약 한 줄과 시간칸을 한 batch로 저장한다. */
export async function insertBooking(db: Db, input: BookingInput) {
  const row = bookingRow(input);
  const hours = input.hours ?? [14];
  await db.batch([
    db.insert(bookings).values(row),
    ...hours.map((hour) =>
      db.insert(slots).values({
        studioId: row.studioId,
        roomId: row.roomId,
        date: row.date,
        hour,
        bookingId: row.id,
      }),
    ),
  ]);
  return row;
}

/** 아트홀 문의 한 줄 (기본: 접수됨, 12-07 14~16시 희망) */
export async function insertInquiry(
  db: Db,
  over: Partial<typeof inquiries.$inferInsert> & { studioId: string; roomId: string },
) {
  const n = next();
  const row = {
    id: `inquiry-${n}`,
    desiredDate: '2026-12-07',
    desiredStartHour: 14,
    desiredEndHour: 16,
    purpose: '리허설',
    headcount: 20,
    customerName: '홍길동',
    phoneNormalized: `0108${String(n).padStart(7, '0')}`,
    email: 'guest@example.com',
    status: 'open' as const,
    createdAt: AT,
    ...over,
  };
  await db.insert(inquiries).values(row);
  return row;
}
