import { POLICY } from '@shared/constants/policy-defaults';
import {
  addDays,
  isValidKstDate,
  minutes,
  slotStartAt,
  todayOf,
  type Clock,
  type KstDate,
} from '@shared/time/kst';

import type { When } from '../types';

// 화면 표시용 계산이다. 실제로 신청할 수 있는지는 서버가 다시 판정한다 (절대 규칙 3).

const FIRST_HOUR = POLICY.openHour;
const LAST_HOUR = POLICY.closeHour - 1;

/** 오늘 포함 14일 */
export function bookableDates(clock: Clock): KstDate[] {
  const today = todayOf(clock);
  return Array.from({ length: POLICY.bookingWindowDays }, (_, i) => addDays(today, i));
}

/** 웹 신청 마감(시작 60분 전)이 지난 칸 */
export function isHourPast(clock: Clock, when: When): boolean {
  const cutoffAt = slotStartAt(when.date, when.hour) - minutes(POLICY.webCutoffMinutes);
  return clock.now() > cutoffAt;
}

/** 처음 고르는 날짜와 시간: 지금 신청할 수 있는 가장 빠른 칸 */
export function defaultWhen(clock: Clock): When {
  const today = todayOf(clock);
  for (let hour = FIRST_HOUR; hour <= LAST_HOUR; hour++) {
    if (!isHourPast(clock, { date: today, hour })) return { date: today, hour };
  }
  return { date: addDays(today, 1), hour: FIRST_HOUR };
}

/** 오늘 신청할 수 있는 칸이 더 없다 (마지막 칸 신청 마감이 지남) */
export function isTodayOver(clock: Clock): boolean {
  const today = todayOf(clock);
  return isHourPast(clock, { date: today, hour: LAST_HOUR });
}

/** 주소(`?date=&hour=`)를 읽는다. 고를 수 없는 값이면 기본값으로 연다. */
export function parseWhenSearch(search: Record<string, unknown>, clock: Clock): When {
  const date = typeof search.date === 'string' ? search.date : '';
  const hour = Number(search.hour);

  const isKnownDate = isValidKstDate(date) && bookableDates(clock).includes(date);
  const isOpenHour = Number.isInteger(hour) && hour >= FIRST_HOUR && hour <= LAST_HOUR;
  if (!isKnownDate || !isOpenHour || isHourPast(clock, { date, hour })) return defaultWhen(clock);

  return { date, hour };
}

/** 하루 시간칸 (10시 칸 ~ 21시 칸) */
export const OPEN_HOURS: readonly number[] = Array.from(
  { length: LAST_HOUR - FIRST_HOUR + 1 },
  (_, i) => FIRST_HOUR + i,
);
