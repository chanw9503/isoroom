import type { AdminBooking, AdminBookingDetail } from '@shared/schemas/admin';

/** 출처 표기 */
export const SOURCE_LABEL: Record<AdminBooking['source'], string> = {
  web: '웹',
  naver: '네이버',
  phone: '전화',
  dm: 'DM',
  walk_in: '현장',
  other: '기타',
  block: '시간 막기',
};

/** 사장님 화면의 상태 표기 */
export const ADMIN_STATUS_LABEL: Record<AdminBooking['status'], string> = {
  pending_payment: '입금 대기',
  confirmed: '확정',
  cancelled: '취소',
  expired: '기한 지남',
};

/** 목록 한 줄의 "누가 · 어디서": `김하늘 · 웹`, 이름이 없으면 `이름 없음 · 전화` */
export function whoLabel(booking: Pick<AdminBooking, 'customerName' | 'source'>): string {
  return `${booking.customerName ?? '이름 없음'} · ${SOURCE_LABEL[booking.source]}`;
}

type Names = Pick<AdminBooking, 'customerName' | 'payerName'>;

/** 입금 대기에서 부르는 이름: 보낼 때 이름(`김하늘1234`), 없으면 예약자 이름 */
export function payerLabel(booking: Names): string {
  return booking.payerName ?? booking.customerName ?? '이름 없음';
}

/** 예약자 이름, 없으면 보낼 때 이름 */
export function nameLabel(booking: Names): string {
  return booking.customerName ?? booking.payerName ?? '이름 없음';
}

/** `01023451234` → `010-2345-1234`. 모르는 형식은 그대로 */
export function phoneLabel(phone: string): string {
  const match = /^(\d{3})(\d{3,4})(\d{4})$/.exec(phone);
  return match ? `${match[1]}-${match[2]}-${match[3]}` : phone;
}

/** 주간 표의 짧은 시간: `19–21` */
export function shortRangeLabel(booking: Pick<AdminBooking, 'startHour' | 'endHour'>): string {
  return `${booking.startHour}–${booking.endHour}`;
}

type BookingEvent = AdminBookingDetail['events'][number];

/** 상태 이력 한 줄의 문장 */
export function eventLabel(event: BookingEvent): string {
  if (event.actor === 'system') return '기한이 지나 자동 취소';
  if (event.actor === 'guest')
    return event.toStatus === 'cancelled' ? '손님이 취소' : '손님이 신청';
  if (event.toStatus === 'confirmed') {
    return event.fromStatus === null ? '사장님이 빠른 입력' : '사장님이 입금 확인';
  }
  if (event.toStatus === 'cancelled') return '사장님이 취소';
  if (event.toStatus === 'pending_payment') return '사장님이 아트홀 문의 승인';
  return '상태 바뀜';
}
