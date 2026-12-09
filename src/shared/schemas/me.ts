import { z } from 'zod';

import { bookingPublicSchema } from './booking';

/** 로그인한 손님 (GET /api/me). lastGuest는 가장 최근 예약에 적은 값 (예약 폼 미리 채우기, ADR 38) */
export const meSchema = z.object({
  email: z.string(),
  lastGuest: z.object({ name: z.string(), phone: z.string(), email: z.string() }).nullable(),
});

export type Me = z.infer<typeof meSchema>;

/** 내 예약 목록 (GET /api/me/bookings). 날짜가 늦은 것부터. token은 확인 링크(/b/<code>#t=<token>)용 */
export const myBookingsSchema = z.object({
  bookings: z.array(bookingPublicSchema.extend({ roomName: z.string(), token: z.string() })),
});

export type MyBookings = z.infer<typeof myBookingsSchema>;
