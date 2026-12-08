import type { BookingStatus } from '@shared/constants/booking-status';

/** 상태는 색만으로 나누지 않고 글자를 함께 쓴다 (ADR 23) */
export const BOOKING_STATUS: Record<BookingStatus, { label: string; chip: string }> = {
  pending_payment: { label: '입금 대기', chip: 'bg-status-held-ink/92' },
  confirmed: { label: '예약 확정', chip: 'bg-status-open-ink/92' },
  expired: { label: '취소됨', chip: 'bg-ink/70' },
  cancelled: { label: '취소됨', chip: 'bg-ink/70' },
};

/** 취소·만료된 예약 (카드는 흑백, 목록은 흐리게) */
export function isEndedStatus(status: BookingStatus | undefined): boolean {
  return status === 'cancelled' || status === 'expired';
}
