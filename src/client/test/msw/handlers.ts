import { http, HttpResponse } from 'msw';

import type { ErrorCode } from '@shared/errors/error-codes';
import type { ProblemDetails } from '@shared/errors/problem-details';
import type { Availability } from '@shared/schemas/availability';
import type {
  AdminBooking,
  AdminBookingDetail,
  AdminInquiry,
  ApprovedInquiry,
} from '@shared/schemas/admin';
import type { BookingPublic, BookingView } from '@shared/schemas/booking';
import type { Me } from '@shared/schemas/me';
import type { AdminPhotoRoom, AdminRoomPhoto } from '@shared/schemas/room-photo';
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
    coverPhoto: null,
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
    coverPhoto: null,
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
    coverPhoto: null,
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

/** 사장님 화면의 예약 한 줄 (기본: 피아노 1, 12/7 19~21시, 웹 신청 입금 대기, 기한 12/7 18:30) */
export function adminBookingOf(over: Partial<AdminBooking> = {}): AdminBooking {
  return {
    id: 'bk-1',
    code: '20261234',
    roomId: 'p1',
    roomName: '피아노 1',
    date: '2026-12-07',
    startHour: 19,
    endHour: 21,
    status: 'pending_payment',
    source: 'web',
    customerName: '김하늘',
    phone: '01023451234',
    email: 'sky@example.com',
    payerName: '김하늘1234',
    headcount: 2,
    amount: 16000,
    depositDeadlineAt: slotStartAt('2026-12-07', 18) + 30 * 60_000,
    memo: null,
    createdAt: slotStartAt('2026-12-07', 17),
    ...over,
  };
}

/** 사장님 화면 기본 예약: 12/7 입금 대기 하나, 확정 둘. 12/9 확정 하나 */
export const TEST_ADMIN_BOOKINGS: AdminBooking[] = [
  adminBookingOf(),
  adminBookingOf({
    id: 'bk-2',
    code: '20261235',
    roomId: 'a',
    roomName: '관현악 A',
    startHour: 10,
    endHour: 12,
    status: 'confirmed',
    source: 'naver',
    customerName: '박서연',
    phone: null,
    email: null,
    payerName: null,
    headcount: null,
    amount: 24000,
    depositDeadlineAt: null,
  }),
  adminBookingOf({
    id: 'bk-3',
    code: '20261236',
    roomId: 'p1',
    startHour: 13,
    endHour: 15,
    status: 'confirmed',
    source: 'phone',
    customerName: null,
    phone: null,
    email: null,
    payerName: null,
    headcount: null,
    depositDeadlineAt: null,
  }),
  adminBookingOf({
    id: 'bk-4',
    code: '20261237',
    roomId: 'a',
    roomName: '관현악 A',
    date: '2026-12-09',
    startHour: 14,
    endHour: 16,
    status: 'confirmed',
    customerName: '이도윤',
  }),
];

/** 예약 상세 (상태 이력 포함) */
export function adminDetailOf(booking: AdminBooking): AdminBookingDetail {
  return {
    ...booking,
    events: [
      {
        fromStatus: null,
        toStatus: 'pending_payment',
        actor: 'guest',
        createdAt: booking.createdAt,
      },
    ],
  };
}

/** 사장님 화면의 아트홀 문의 (기본: 정유나, 12/12(토) 15~17시 희망, 12/6 21:10 접수) */
export function adminInquiryOf(over: Partial<AdminInquiry> = {}): AdminInquiry {
  return {
    id: 'inq-1',
    roomId: 'hall',
    roomName: '아트홀',
    desiredDate: '2026-12-12',
    desiredStartHour: 15,
    desiredEndHour: 17,
    purpose: '피아노 트리오 연주회 리허설',
    headcount: 12,
    equipmentNote: '그랜드 피아노, 보면대 3개',
    customerName: '정유나',
    phone: '01034560917',
    email: 'yuna@example.com',
    status: 'open',
    rejectReason: null,
    decidedAt: null,
    createdAt: slotStartAt('2026-12-06', 21) + 10 * 60_000,
    booking: null,
    ...over,
  };
}

/** 접수된 문의 둘: 정유나(12/12 15~17시), 오세훈(12/19 13~16시) */
export const TEST_ADMIN_INQUIRIES: AdminInquiry[] = [
  adminInquiryOf(),
  adminInquiryOf({
    id: 'inq-2',
    desiredDate: '2026-12-19',
    desiredStartHour: 13,
    desiredEndHour: 16,
    purpose: '합창단 정기 연습',
    headcount: 30,
    equipmentNote: null,
    customerName: '오세훈',
    phone: '01055550202',
    email: 'se@example.com',
    createdAt: slotStartAt('2026-12-07', 10) + 20 * 60_000,
  }),
];

/** 승인 응답: 만들어진 입금 대기 예약 + 입금 계좌 */
export function approvedInquiryOf(
  inquiry: AdminInquiry,
  body: { date: string; hours: number[]; amount: number },
): ApprovedInquiry {
  return {
    ...adminBookingOf({
      id: `bk-${inquiry.id}`,
      code: '20261290',
      roomId: inquiry.roomId,
      roomName: inquiry.roomName,
      date: body.date,
      startHour: body.hours[0] ?? 0,
      endHour: (body.hours.at(-1) ?? 0) + 1,
      customerName: inquiry.customerName,
      phone: inquiry.phone,
      email: inquiry.email,
      payerName: `${inquiry.customerName ?? ''}1290`,
      headcount: inquiry.headcount,
      amount: body.amount,
      depositDeadlineAt: slotStartAt('2026-12-07', 14) + 20 * 60_000,
    }),
    payment: { bankName: '테스트은행', bankAccount: '000-00-000000', bankHolder: '테스트 예금주' },
  };
}

/** 사장님 방 사진 한 장 (피아노 1) */
export function adminPhotoOf(n: number, caption: string | null = null): AdminRoomPhoto {
  return { id: `ph-${n}`, src: `/media/rooms/p1/ph-${n}-1280.webp`, caption };
}

/** 피아노 1의 사진 3장 (첫 장이 대표) */
export const TEST_ADMIN_PHOTOS: AdminRoomPhoto[] = [
  adminPhotoOf(1, '방 전체'),
  adminPhotoOf(2, '업라이트 피아노 가까이'),
  adminPhotoOf(3),
];

/** 사진 메뉴의 방 목록: 피아노 1만 사진이 있다 */
export const TEST_ADMIN_PHOTO_ROOMS: AdminPhotoRoom[] = TEST_ROOMS.map((room) => ({
  roomId: room.id,
  name: room.name,
  photoCount: room.id === 'p1' ? TEST_ADMIN_PHOTOS.length : 0,
  coverSrc: room.id === 'p1' ? TEST_ADMIN_PHOTOS[0]!.src : null,
}));

export function problem(status: number, code: ErrorCode): HttpResponse<ProblemDetails> {
  return HttpResponse.json(
    { type: 'about:blank', title: code, status, code, requestId: 'req-test' },
    { status, headers: { 'Content-Type': 'application/problem+json' } },
  );
}

/** 로그인한 손님 (지난 예약 없음) */
export const TEST_ME: Me = { email: 'guest@example.com', lastGuest: null };

export const handlers = [
  // 3D 성능 기록은 보내고 잊는다 (ADR 30)
  http.post('/api/telemetry/3d', () => new HttpResponse(null, { status: 204 })),
  http.get('/api/rooms', () => HttpResponse.json({ rooms: TEST_ROOMS, floorLayout: TEST_FLOOR })),
  http.get('/api/rooms/:roomId', ({ params }) => {
    const room = TEST_ROOMS.find((r) => r.id === params.roomId);
    return room
      ? HttpResponse.json({ ...room, gltfUrl: null, scene3d: null, photos: [] })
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
  // 손님은 기본으로 로그인한 상태 (로그인 전 화면은 그 테스트에서 401로 바꾼다)
  http.get('/api/me', () => HttpResponse.json(TEST_ME)),
  http.post('/api/auth/sign-out', () => HttpResponse.json({ success: true })),
  http.get('/api/admin/me', () => HttpResponse.json({ email: 'owner@example.com' })),
  http.get('/api/admin/room-photos', () => HttpResponse.json({ rooms: TEST_ADMIN_PHOTO_ROOMS })),
  http.get('/api/admin/rooms/:roomId/photos', ({ params }) =>
    TEST_ROOMS.some((r) => r.id === params.roomId)
      ? HttpResponse.json({ photos: params.roomId === 'p1' ? TEST_ADMIN_PHOTOS : [] })
      : problem(404, 'NOT_FOUND'),
  ),
  http.get('/api/admin/bookings', ({ request }) => {
    const query = new URL(request.url).searchParams;
    const date = query.get('date');
    const from = query.get('from') ?? '';
    const to = query.get('to') ?? '';
    const bookings = TEST_ADMIN_BOOKINGS.filter((b) =>
      date ? b.date === date : b.date >= from && b.date <= to,
    );
    return HttpResponse.json({ bookings });
  }),
  // 예약 상세(:id)보다 먼저 둔다
  http.get('/api/admin/bookings/pending', () =>
    HttpResponse.json({
      bookings: TEST_ADMIN_BOOKINGS.filter((b) => b.status === 'pending_payment'),
    }),
  ),
  http.post('/api/admin/bookings/:id/confirm', ({ params }) => {
    const booking = TEST_ADMIN_BOOKINGS.find((b) => b.id === params.id);
    return booking
      ? HttpResponse.json({ ...booking, status: 'confirmed' })
      : problem(404, 'NOT_FOUND');
  }),
  http.post('/api/admin/bookings/:id/cancel', ({ params }) => {
    const booking = TEST_ADMIN_BOOKINGS.find((b) => b.id === params.id);
    return booking
      ? HttpResponse.json({ ...booking, status: 'cancelled' })
      : problem(404, 'NOT_FOUND');
  }),
  http.get('/api/admin/bookings/:id', ({ params }) => {
    const booking = TEST_ADMIN_BOOKINGS.find((b) => b.id === params.id);
    return booking ? HttpResponse.json(adminDetailOf(booking)) : problem(404, 'NOT_FOUND');
  }),
  http.get('/api/admin/inquiries', ({ request }) => {
    const status = new URL(request.url).searchParams.get('status');
    return HttpResponse.json({
      inquiries: TEST_ADMIN_INQUIRIES.filter((i) => i.status === status),
    });
  }),
  http.post('/api/admin/inquiries/:id/approve', async ({ params, request }) => {
    const inquiry = TEST_ADMIN_INQUIRIES.find((i) => i.id === params.id);
    const body = (await request.json()) as { date: string; hours: number[]; amount: number };
    return inquiry
      ? HttpResponse.json(approvedInquiryOf(inquiry, body))
      : problem(404, 'NOT_FOUND');
  }),
  http.post('/api/admin/inquiries/:id/reject', ({ params }) =>
    TEST_ADMIN_INQUIRIES.some((i) => i.id === params.id)
      ? HttpResponse.json({ inquiryId: params.id, status: 'rejected' })
      : problem(404, 'NOT_FOUND'),
  ),
  http.get('/api/bookings/:code', ({ params, request }) =>
    params.code === TEST_BOOKING_VIEW.code && request.headers.get('X-Booking-Token') === 'tok'
      ? HttpResponse.json(TEST_BOOKING_VIEW)
      : problem(404, 'NOT_FOUND'),
  ),
];
