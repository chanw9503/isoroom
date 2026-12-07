import { z } from 'zod';

import {
  ACTORS,
  BOOKING_SOURCES,
  BOOKING_STATUSES,
  INQUIRY_STATUSES,
} from '../constants/booking-status';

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

/** 사장님 화면이 한 번에 볼 수 있는 가장 긴 날짜 범위 (PC 주간 표는 7일) */
export const ADMIN_RANGE_MAX_DAYS = 14;

/** 그날 하나(`?date=`) 또는 여러 날짜(`?from=&to=`, 둘 다 포함). 둘을 섞으면 VALIDATION */
export const adminBookingListQuerySchema = z.union([
  z.strictObject({ date: dateSchema }),
  z.strictObject({ from: dateSchema, to: dateSchema }),
]);

export type AdminBookingListQuery = z.infer<typeof adminBookingListQuerySchema>;

export const adminBookingListSchema = z.object({ bookings: z.array(adminBookingSchema) });

/** 예약 상태 이력 한 줄. 사장님 이메일은 보여주지 않고 누가 했는지(손님·사장님·자동)만 */
export const adminBookingEventSchema = z.object({
  fromStatus: z.string().nullable(),
  toStatus: z.string(),
  actor: z.enum(ACTORS),
  createdAt: z.number().int(),
});

/** 예약 상세: 예약 한 줄 + 상태 이력(오래된 것부터) */
export const adminBookingDetailSchema = adminBookingSchema.extend({
  events: z.array(adminBookingEventSchema),
});

export type AdminBookingDetail = z.infer<typeof adminBookingDetailSchema>;

/** 빠른 입력에 쓸 수 있는 출처. 웹 신청(web)과 시간 막기(block)는 여기로 들어오지 않는다. */
export const QUICK_SOURCES = ['naver', 'phone', 'dm', 'walk_in', 'other'] as const;

/** 빠른 입력으로 저장할 수 있는 상태: 입금 받음(확정) 또는 입금 기다림 */
export const QUICK_STATUSES = ['confirmed', 'pending_payment'] as const;

/**
 * 빠른 예약 입력 (네이버·전화로 받은 예약). 상태가 없으면 확정.
 * 입금 대기의 기한과 입금자명은 서버가 정한다 (본문으로 받지 않는다).
 */
export const quickBookingBodySchema = z.strictObject({
  roomId: z.string().min(1).max(100),
  date: dateSchema,
  hours: hoursSchema,
  source: z.enum(QUICK_SOURCES),
  name: z.string().trim().min(1).max(30).optional(),
  memo: z.string().trim().max(500).optional(),
  /** 입금 대기면 꼭 있어야 한다 (입금이 늦을 때 연락, 번호당 입금 대기 1건) */
  phone: z.string().trim().min(1).max(30).optional(),
  status: z.enum(QUICK_STATUSES).optional(),
});

export type QuickBookingBody = z.infer<typeof quickBookingBodySchema>;

/** 아트홀 문의 승인. 금액은 사장님이 정한다 (관리자 인증을 통과한 요청만 금액을 받는 예외). */
export const approveInquiryBodySchema = z.strictObject({
  date: dateSchema,
  hours: hoursSchema,
  amount: z.number().int().min(0).max(100_000_000),
});

export type ApproveInquiryBody = z.infer<typeof approveInquiryBodySchema>;

/** 승인 응답: 만들어진 입금 대기 예약 + 손님에게 보낼 안내 문장에 쓸 입금 계좌 */
export const approvedInquirySchema = adminBookingSchema.extend({
  payment: z.object({ bankName: z.string(), bankAccount: z.string(), bankHolder: z.string() }),
});

export type ApprovedInquiry = z.infer<typeof approvedInquirySchema>;

/** 아트홀 문의 거절. 이유는 손님 안내 메일에 들어간다. */
export const rejectInquiryBodySchema = z.strictObject({
  reason: z.string().trim().min(1).max(500),
});

export type RejectInquiryBody = z.infer<typeof rejectInquiryBodySchema>;

/** 지금 들어온 사장님 (Access가 확인한 이메일) */
export const adminMeSchema = z.object({ email: z.string() });

/** 사장님 화면의 아트홀 문의 한 줄. 개인정보를 지운 문의는 이름·연락처·이메일이 null. 승인한 문의에는 만들어진 예약 */
export const adminInquirySchema = z.object({
  id: z.string(),
  roomId: z.string(),
  roomName: z.string(),
  desiredDate: z.string(),
  desiredStartHour: z.number().int(),
  desiredEndHour: z.number().int(),
  purpose: z.string(),
  headcount: z.number().int(),
  equipmentNote: z.string().nullable(),
  customerName: z.string().nullable(),
  phone: z.string().nullable(),
  email: z.string().nullable(),
  status: z.enum(INQUIRY_STATUSES),
  rejectReason: z.string().nullable(),
  decidedAt: z.number().int().nullable(),
  createdAt: z.number().int(),
  booking: adminBookingSchema.nullable(),
});

export type AdminInquiry = z.infer<typeof adminInquirySchema>;

export const adminInquiryListQuerySchema = z.strictObject({ status: z.enum(INQUIRY_STATUSES) });

export const adminInquiryListSchema = z.object({ inquiries: z.array(adminInquirySchema) });
