import { http, HttpResponse } from 'msw';

import type { ErrorCode } from '@shared/errors/error-codes';
import type { ProblemDetails } from '@shared/errors/problem-details';
import type { Availability } from '@shared/schemas/availability';
import type { BookingPublic, BookingView } from '@shared/schemas/booking';
import { slotStartAt } from '@shared/time/kst';
import type { FloorLayout, RoomSummary } from '@shared/schemas/room';

// 화면 테스트의 기본 서버 응답 (.claude/rules/testing.md). 운영 코드에서 가져오지 않는다.
// 테스트마다 다른 응답이 필요하면 그 테스트 안에서 server.use(...)로 바꾼다.

export const TEST_ROOMS: RoomSummary[] = [
  {
    id: 'hall',
    name: '아트홀',
    kind: 'hall',
    bookingMode: 'inquiry',
    capacity: 40,
    hourlyRate: 50000,
    equipment: [],
    layout3d: { x: 0, z: 0, width: 10, depth: 12 },
  },
  {
    id: 'a',
    name: '관현악 A',
    kind: 'practice',
    bookingMode: 'instant',
    capacity: 6,
    hourlyRate: 12000,
    equipment: ['업라이트 피아노', '보면대 6개'],
    layout3d: { x: 10, z: 0, width: 5, depth: 4 },
  },
  {
    id: 'p1',
    name: '피아노 1',
    kind: 'practice',
    bookingMode: 'instant',
    capacity: 2,
    hourlyRate: 8000,
    equipment: ['업라이트 피아노'],
    layout3d: { x: 10, z: 4, width: 3, depth: 3 },
  },
];

export const TEST_FLOOR: FloorLayout = {
  width: 20,
  depth: 12,
  doors: [{ x: 20, z: 8, length: 3, axis: 'z', kind: 'entrance' }],
};

/** 그날 모든 칸이 비어 있는 시간표 */
export function freeDay(date: string): Availability {
  return {
    date,
    rooms: TEST_ROOMS.map((room) => ({
      roomId: room.id,
      hours: Array.from({ length: 12 }, (_, i) => ({ hour: 10 + i, state: 'free' as const })),
    })),
  };
}

/** 입금 대기 중인 예약 (피아노 1, 12/7 19~21시, 기한 12/6 15:00) */
export const TEST_BOOKING_VIEW: BookingView = {
  code: '20261234',
  roomId: 'p1',
  roomName: '피아노 1',
  date: '2026-12-07',
  startHour: 19,
  endHour: 21,
  status: 'pending_payment',
  headcount: 2,
  amount: 16000,
  payerName: '김하늘1234',
  depositDeadlineAt: slotStartAt('2026-12-06', 15),
  payment: { bankName: '테스트은행', bankAccount: '000-00-000000', bankHolder: '테스트 예금주' },
  doorGuide: null,
};

/** 신청 성공 응답에 담기는 예약 (방 이름·계좌·출입 안내 없음) */
export function bookingPublicOf(view: BookingView): BookingPublic {
  const { roomName: _roomName, payment: _payment, doorGuide: _doorGuide, ...booking } = view;
  return booking;
}

export function problem(status: number, code: ErrorCode): HttpResponse<ProblemDetails> {
  return HttpResponse.json(
    { type: 'about:blank', title: code, status, code, requestId: 'req-test' },
    { status, headers: { 'Content-Type': 'application/problem+json' } },
  );
}

export const handlers = [
  // 3D 성능 기록은 보내고 잊는다 (ADR 30)
  http.post('/api/telemetry/3d', () => new HttpResponse(null, { status: 204 })),
  http.get('/api/rooms', () => HttpResponse.json({ rooms: TEST_ROOMS, floorLayout: TEST_FLOOR })),
  http.get('/api/rooms/:roomId', ({ params }) => {
    const room = TEST_ROOMS.find((r) => r.id === params.roomId);
    return room
      ? HttpResponse.json({ ...room, gltfUrl: null, scene3d: null })
      : problem(404, 'NOT_FOUND');
  }),
  http.get('/api/availability', ({ request }) => {
    const date = new URL(request.url).searchParams.get('date') ?? '';
    return HttpResponse.json(freeDay(date));
  }),
  http.post('/api/bookings', () =>
    HttpResponse.json(
      { booking: bookingPublicOf(TEST_BOOKING_VIEW), token: 'tok' },
      { status: 201 },
    ),
  ),
  http.post('/api/inquiries', () => HttpResponse.json({ inquiryId: 'inq-1' }, { status: 201 })),
  http.get('/api/bookings/:code', ({ params, request }) =>
    params.code === TEST_BOOKING_VIEW.code && request.headers.get('X-Booking-Token') === 'tok'
      ? HttpResponse.json(TEST_BOOKING_VIEW)
      : problem(404, 'NOT_FOUND'),
  ),
];
