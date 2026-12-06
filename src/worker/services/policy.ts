import { POLICY } from '@shared/constants/policy-defaults';
import type { BookingMode } from '@shared/constants/booking-status';
import {
  addDays,
  isValidKstDate,
  minutes,
  slotStartAt,
  todayOf,
  type Clock,
  type KstDate,
  type UtcMs,
} from '@shared/time/kst';

import { AppError } from '../errors/app-error';

/** 입금 기한 = min(기준 시각 + 2시간, 시작 − 30분). 기준은 신청 시각(아트홀은 승인 시각). */
export function paymentDeadlineAt(basedAt: UtcMs, startAt: UtcMs): UtcMs {
  return Math.min(
    basedAt + minutes(POLICY.paymentWindowMinutes),
    startAt - minutes(POLICY.paymentBeforeStartMinutes),
  );
}

/**
 * 입금 기한이 지났는지. 기한 시각부터 지난 것으로 본다 (조회는 빈칸, 신청은 만료 대상, 입금 확인은 거절).
 * 장부 문장(만료 UPDATE)도 같은 경계 `deposit_deadline_at <= now`를 쓴다.
 */
export function isPastDeadline(depositDeadlineAt: UtcMs | null, now: UtcMs): boolean {
  return depositDeadlineAt !== null && depositDeadlineAt <= now;
}

/** 금액(원) = 시간당 요금 × 시간 */
export function priceOf(hourlyRate: number, hours: number): number {
  return hourlyRate * hours;
}

/** 시간 모양 검사: 영업시간 안, 오름차순으로 이어짐, 최소 시간. 어기면 VALIDATION. */
export function assertValidHours(hours: readonly number[], mode: BookingMode): void {
  const invalid = () => new AppError('VALIDATION', { hours: 'VALIDATION' });
  if (hours.length < POLICY.minHours[mode]) throw invalid();
  for (const [i, hour] of hours.entries()) {
    if (!Number.isInteger(hour) || hour < POLICY.openHour || hour >= POLICY.closeHour) {
      throw invalid();
    }
    if (i > 0 && hour !== (hours[i - 1] as number) + 1) throw invalid();
  }
}

/** 웹 신청 기간: 오늘 포함 14일 안, 시작 1시간 전까지. 어기면 BOOKING_CLOSED (없는 날짜는 VALIDATION). */
export function assertBookingWindow(date: KstDate, startHour: number, clock: Clock): void {
  if (!isValidKstDate(date)) throw new AppError('VALIDATION', { date: 'VALIDATION' });
  const today = todayOf(clock);
  const lastDay = addDays(today, POLICY.bookingWindowDays - 1);
  const closesAt = slotStartAt(date, startHour) - minutes(POLICY.webCutoffMinutes);
  if (date < today || date > lastDay || clock.now() > closesAt) {
    throw new AppError('BOOKING_CLOSED');
  }
}

/** 아트홀 승인 마감: 시작 1시간 전부터는 승인할 수 없다 (ADR 0027). 어기면 BOOKING_CLOSED (없는 날짜는 VALIDATION). */
export function assertApprovalWindow(date: KstDate, startHour: number, clock: Clock): void {
  if (!isValidKstDate(date)) throw new AppError('VALIDATION', { date: 'VALIDATION' });
  const closesAt = slotStartAt(date, startHour) - minutes(POLICY.hallApprovalCutoffMinutes);
  if (clock.now() >= closesAt) throw new AppError('BOOKING_CLOSED');
}

export type OccupiedHour = { hour: number; isCleanup: boolean };

/** 예약이 잡는 시간칸. 아트홀은 끝난 뒤 정리 칸을 더하되, 영업시간 밖이면 잡지 않는다. */
export function occupiedHours(hours: readonly number[], mode: BookingMode): OccupiedHour[] {
  const result = hours.map((hour) => ({ hour, isCleanup: false }));
  if (mode === 'inquiry' && hours.length > 0) {
    const last = hours[hours.length - 1] as number;
    for (let extra = 1; extra <= POLICY.hallCleanupHours; extra += 1) {
      const hour = last + extra;
      if (hour < POLICY.closeHour) result.push({ hour, isCleanup: true });
    }
  }
  return result;
}
