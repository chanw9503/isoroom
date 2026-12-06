import type { RoomSummary } from '@shared/schemas/room';

/**
 * "1시간 N원부터"에 쓰는 바로 예약할 수 있는 방(연습실)의 가장 싼 시간당 요금.
 * 표시용이다. 실제 금액은 서버가 계산한다 (절대 규칙 3). 연습실이 없으면 null.
 */
export function priceFrom(rooms: readonly RoomSummary[]): number | null {
  const rates = rooms.filter((r) => r.bookingMode === 'instant').map((r) => r.hourlyRate);
  return rates.length > 0 ? Math.min(...rates) : null;
}
