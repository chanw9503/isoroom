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
