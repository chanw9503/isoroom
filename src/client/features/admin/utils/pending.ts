import type { AdminBooking } from '@shared/schemas/admin';
import { minutes, type Clock, type UtcMs } from '@shared/time/kst';

import { deadlineLabel, leftLabel } from '@client/shared/lib/kst-format';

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

/** 이만큼 남으면 급함 (빨간색) */
const URGENT_LEFT_MS = minutes(40);
/** 이보다 많이 남으면 남은 시간 대신 기한만 보인다 (아트홀 승인처럼 기한이 먼 경우) */
const SHOW_DEADLINE_ONLY_AFTER_MS = minutes(6 * 60);

export type DeadlineLeft = { label: string; isUrgent: boolean };

/**
 * 사장님 화면의 남은 시간 (ADR 33): `35분 남음 · 14:55까지`.
 * 판, 입금 대기 목록, 상세가 모두 이것을 쓴다. 기한이 지났으면 null.
 */
export function deadlineLeft(clock: Clock, at: UtcMs): DeadlineLeft | null {
  const left = at - clock.now();
  if (left <= 0) return null;
  if (left > SHOW_DEADLINE_ONLY_AFTER_MS) {
    return { label: deadlineLabel(clock, at), isUrgent: false };
  }
  return {
    label: `${leftLabel(left)} · ${deadlineLabel(clock, at, { omitToday: true })}`,
    isUrgent: left <= URGENT_LEFT_MS,
  };
}

/** 입금 대기 예약의 남은 시간. 다른 상태거나 기한이 지났으면 null */
export function pendingLeft(booking: AdminBooking, clock: Clock): DeadlineLeft | null {
  return booking.status === 'pending_payment' && booking.depositDeadlineAt !== null
    ? deadlineLeft(clock, booking.depositDeadlineAt)
    : null;
}

/** 남은 시간 글자색: 급하면 빨강, 아니면 입금 대기색 */
export function leftTone(isUrgent: boolean): string {
  return isUrgent ? 'text-danger' : 'text-status-held-ink';
}
