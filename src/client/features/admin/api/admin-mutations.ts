import type {
  AdminBooking,
  ApproveInquiryBody,
  ApprovedInquiry,
  QuickBookingBody,
} from '@shared/schemas/admin';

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

/** 아트홀 문의 승인: 사장님이 정한 날짜·시간·금액으로 입금 대기 예약을 만든다 */
export function approveInquiry(id: string, body: ApproveInquiryBody) {
  return parseResponse<ApprovedInquiry>(
    api.api.admin.inquiries[':id'].approve.$post({ param: { id } }, jsonInit(body)),
  );
}

/** 아트홀 문의 거절. 이유는 M5부터 손님 메일에 들어간다 */
export function rejectInquiry(id: string, reason: string) {
  return parseResponse<{ inquiryId: string; status: 'rejected' }>(
    api.api.admin.inquiries[':id'].reject.$post({ param: { id } }, jsonInit({ reason })),
  );
}

/** 주소에 :id가 있는 라우트는 본문 타입이 없어(서버가 parseInput으로 직접 검사) 본문을 init으로 보낸다 */
function jsonInit(body: unknown) {
  return {
    init: { body: JSON.stringify(body), headers: { 'Content-Type': 'application/json' } },
  };
}
