import type { BookingPublic, CreateBookingBody } from '@shared/schemas/booking';

import { api, parseResponse } from '@client/api/api-client';

export type CreatedBooking = { booking: BookingPublic; token: string };

/** 예약 신청. 중복 방지 키는 부르는 쪽이 만든다 (재시도에 같은 키를 쓰려고). */
export function createBooking(body: CreateBookingBody, idempotencyKey: string) {
  return parseResponse<CreatedBooking>(
    api.api.bookings.$post({ json: body }, { headers: { 'Idempotency-Key': idempotencyKey } }),
  );
}
