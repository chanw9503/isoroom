import { addDays, isValidKstDate, todayOf, type Clock } from '@shared/time/kst';

import {
  bookableDates,
  FIRST_HOUR,
  isHourPast,
  LAST_HOUR,
} from '@client/shared/lib/booking-window';

import type { When } from '../types';

// 화면 표시용 계산이다. 실제로 신청할 수 있는지는 서버가 다시 판정한다 (절대 규칙 3).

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
