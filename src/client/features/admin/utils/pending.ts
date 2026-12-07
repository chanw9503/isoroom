import type { AdminBooking } from '@shared/schemas/admin';
import type { UtcMs } from '@shared/time/kst';

const LAST_DIGITS = 4;

/**
 * 입금 대기 검색: 이름 일부(예약자 이름, 보낼 때 이름) 또는 연락처 끝 4자리.
 * 하이픈·공백은 무시한다. 빈 검색어면 모두.
 */
export function filterPending(bookings: AdminBooking[], query: string): AdminBooking[] {
  const text = query.trim();
  if (!text) return bookings;
  const digits = text.replace(/[^0-9]/g, '');
  const isLastDigits = digits.length === LAST_DIGITS && /^[0-9\s-]+$/.test(text);
  return bookings.filter((booking) => {
    if (isLastDigits && booking.phone?.endsWith(digits)) return true;
    return [booking.customerName, booking.payerName].some((name) => name?.includes(text));
  });
}

/** 기한 전 입금 대기만 (기한 > 지금. 서버의 입금 확인 조건과 같다) */
export function livePending(bookings: AdminBooking[], now: UtcMs): AdminBooking[] {
  return bookings.filter(
    (booking) =>
      booking.status === 'pending_payment' &&
      booking.depositDeadlineAt !== null &&
      booking.depositDeadlineAt > now,
  );
}
