import { z } from 'zod';

import { BOOKING_SOURCES, BOOKING_STATUSES } from '../constants/booking-status';

const dateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const hoursSchema = z.array(z.number().int()).min(1).max(12);

/** 사장님 화면의 예약 한 줄. 사장님만 보므로 연락처를 넣는다. */
export const adminBookingSchema = z.object({
  id: z.string(),
  code: z.string(),
  roomId: z.string(),
  roomName: z.string(),
  date: z.string(),
  startHour: z.number().int(),
  endHour: z.number().int(),
  /** 기한 지난 입금 대기는 만료 처리 전이어도 expired로 보여준다 */
  status: z.enum(BOOKING_STATUSES),
  source: z.enum(BOOKING_SOURCES),
  customerName: z.string().nullable(),
  phone: z.string().nullable(),
  email: z.string().nullable(),
  payerName: z.string().nullable(),
  headcount: z.number().int().nullable(),
  amount: z.number().int(),
  depositDeadlineAt: z.number().int().nullable(),
  memo: z.string().nullable(),
  createdAt: z.number().int(),
});

export type AdminBooking = z.infer<typeof adminBookingSchema>;

export const adminBookingListQuerySchema = z.object({ date: dateSchema });

export const adminBookingListSchema = z.object({ bookings: z.array(adminBookingSchema) });

/** 빠른 입력에 쓸 수 있는 출처. 웹 신청(web)과 시간 막기(block)는 여기로 들어오지 않는다. */
export const QUICK_SOURCES = ['naver', 'phone', 'dm', 'walk_in', 'other'] as const;

/** 빠른 예약 입력 (네이버·전화로 받은 예약). 바로 확정된다. */
export const quickBookingBodySchema = z.strictObject({
  roomId: z.string().min(1).max(100),
  date: dateSchema,
  hours: hoursSchema,
  source: z.enum(QUICK_SOURCES),
  name: z.string().trim().min(1).max(30).optional(),
  memo: z.string().trim().max(500).optional(),
});

export type QuickBookingBody = z.infer<typeof quickBookingBodySchema>;

/** 아트홀 문의 승인. 금액은 사장님이 정한다 (관리자 인증을 통과한 요청만 금액을 받는 예외). */
export const approveInquiryBodySchema = z.strictObject({
  date: dateSchema,
  hours: hoursSchema,
  amount: z.number().int().min(0).max(100_000_000),
});

export type ApproveInquiryBody = z.infer<typeof approveInquiryBodySchema>;

/** 아트홀 문의 거절. 이유는 손님 안내 메일에 들어간다. */
export const rejectInquiryBodySchema = z.strictObject({
  reason: z.string().trim().min(1).max(500),
});

export type RejectInquiryBody = z.infer<typeof rejectInquiryBodySchema>;
