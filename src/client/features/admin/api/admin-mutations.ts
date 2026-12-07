import type { AdminBooking, QuickBookingBody } from '@shared/schemas/admin';

import { api, parseResponse } from '@client/api/api-client';

/** 입금 확인: 입금 대기 → 확정. 기한이 지났으면 서버가 INVALID_STATE */
export function confirmBooking(id: string) {
  return parseResponse<AdminBooking>(
    api.api.admin.bookings[':id'].confirm.$post({ param: { id } }),
  );
}

/** 예약 취소: 입금 대기·확정 → 취소. 시간칸이 바로 풀린다 */
export function cancelBooking(id: string) {
  return parseResponse<AdminBooking>(api.api.admin.bookings[':id'].cancel.$post({ param: { id } }));
}

/** 빠른 입력: 네이버·전화 등으로 받은 예약을 바로 확정으로 저장. 금액은 보내지 않는다 (서버가 정함) */
export function createQuickBooking(body: QuickBookingBody) {
  return parseResponse<AdminBooking>(api.api.admin.bookings.$post({ json: body }));
}
