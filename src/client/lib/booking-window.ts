import { POLICY } from '@shared/constants/policy-defaults';
import { addDays, minutes, slotStartAt, todayOf, type Clock, type KstDate } from '@shared/time/kst';

// 손님이 고를 수 있는 날짜·시간칸. 화면 표시용 계산이다 (판정은 서버, 절대 규칙 3).

export const FIRST_HOUR = POLICY.openHour;
export const LAST_HOUR = POLICY.closeHour - 1;

/** 오늘 포함 14일 */
export function bookableDates(clock: Clock): KstDate[] {
  const today = todayOf(clock);
  return Array.from({ length: POLICY.bookingWindowDays }, (_, i) => addDays(today, i));
}

/** 웹 신청 마감(시작 60분 전)이 지난 칸 */
export function isHourPast(clock: Clock, slot: { date: KstDate; hour: number }): boolean {
  const cutoffAt = slotStartAt(slot.date, slot.hour) - minutes(POLICY.webCutoffMinutes);
  return clock.now() > cutoffAt;
}

/** 하루 시간칸 (10시 칸 ~ 21시 칸) */
export const OPEN_HOURS: readonly number[] = Array.from(
  { length: LAST_HOUR - FIRST_HOUR + 1 },
  (_, i) => FIRST_HOUR + i,
);
