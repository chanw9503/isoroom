/** 예약 상태 (POC). v1 상태는 DB CHECK에만 미리 열어 두고 코드에서는 아직 쓰지 않는다. */
export const BOOKING_STATUSES = ['pending_payment', 'confirmed', 'expired', 'cancelled'] as const;
export type BookingStatus = (typeof BOOKING_STATUSES)[number];

/** 아트홀 문의 상태 */
export const INQUIRY_STATUSES = ['open', 'approved', 'rejected'] as const;
export type InquiryStatus = (typeof INQUIRY_STATUSES)[number];

/** 예약 방식: 바로 신청(연습실) / 문의(아트홀) */
export const BOOKING_MODES = ['instant', 'inquiry'] as const;
export type BookingMode = (typeof BOOKING_MODES)[number];

/** 예약 출처. block은 v1 시간 막기 */
export const BOOKING_SOURCES = [
  'web',
  'naver',
  'phone',
  'dm',
  'walk_in',
  'other',
  'block',
] as const;
export type BookingSource = (typeof BOOKING_SOURCES)[number];

/** 상태를 바꾼 쪽 */
export const ACTORS = ['guest', 'owner', 'system'] as const;
export type Actor = (typeof ACTORS)[number];
