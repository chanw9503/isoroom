import { z } from 'zod';

import { BOOKING_STATUSES } from '../constants/booking-status';

/** 손님에게 보여 주는 예약 정보. 연락처·토큰·내부 id는 넣지 않는다. */
export const bookingPublicSchema = z.object({
  code: z.string(),
  roomId: z.string(),
  date: z.string(),
  startHour: z.number().int(),
  endHour: z.number().int(),
  status: z.enum(BOOKING_STATUSES),
  headcount: z.number().int().nullable(),
  /** 서버가 계산해 고정한 금액(원) */
  amount: z.number().int(),
  payerName: z.string().nullable(),
  /** 입금 기한 (UTC 밀리초). 입금 대기가 아니면 null일 수 있다 */
  depositDeadlineAt: z.number().int().nullable(),
});

export type BookingPublic = z.infer<typeof bookingPublicSchema>;

/** 예약 신청 본문. 금액·기한은 받지 않는다 (모르는 필드는 VALIDATION). */
export const createBookingBodySchema = z.strictObject({
  roomId: z.string().min(1).max(100),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  hours: z.array(z.number().int()).min(1).max(12),
  name: z.string().trim().min(1).max(30),
  /** 모양은 서버가 정규화하며 다시 검사한다 (휴대폰만) */
  phone: z.string().min(1).max(30),
  email: z.email().max(254),
  headcount: z.number().int().min(1).max(100),
  /** Cloudflare Turnstile 위젯이 준 값 */
  turnstileToken: z.string().min(1).max(2048),
});

/** 신청 성공 응답. 토큰은 확인 링크(`/b/<code>#t=<token>`)에만 쓴다. */
export const createdBookingSchema = z.object({
  booking: bookingPublicSchema,
  token: z.string(),
});

export type CreateBookingBody = z.infer<typeof createBookingBodySchema>;

/** 손님 확인 페이지 (`GET /api/bookings/:code`). 입금 안내는 입금 대기일 때, 도어락 안내는 확정일 때만 있다. */
export const bookingViewSchema = bookingPublicSchema.extend({
  roomName: z.string(),
  payment: z
    .object({ bankName: z.string(), bankAccount: z.string(), bankHolder: z.string() })
    .nullable(),
  doorGuide: z.string().nullable(),
});

export type BookingView = z.infer<typeof bookingViewSchema>;
