import { POLICY } from '@shared/constants/policy-defaults';
import {
  addDays,
  isValidKstDate,
  minutes,
  slotStartAt,
  todayOf,
  type Clock,
} from '@shared/time/kst';

import type { HourRange } from '../types';

// 화면 표시용 계산이다. 실제로 신청할 수 있는지는 서버가 다시 판정한다 (절대 규칙 3).

/** 한 번 누른 결과. blocked: 사이에 찬 칸이 있어 늘리지 못함 (짧게 알린다) */
export type RangeTap = { range: HourRange | null; blocked: boolean };

const single = (hour: number): HourRange => ({ from: hour, to: hour + 1 });

/**
 * 시간 칸을 누른 뒤의 범위. 첫 누름 = 시작(1시간), 두 번째 누름 = 끝.
 * 고른 칸을 다시 누르면 처음부터, 범위 밖을 누르면 새 시작.
 * @param open 누를 수 있는 시간칸 (빈 칸이고 마감 전)
 */
export function nextRange(
  current: HourRange | null,
  tapped: number,
  open: ReadonlySet<number>,
): RangeTap {
  if (current && tapped >= current.from && tapped < current.to) {
    return { range: null, blocked: false };
  }
  if (!open.has(tapped)) return { range: current, blocked: false };

  const isWaitingForEnd = current !== null && current.to - current.from === 1;
  if (!isWaitingForEnd || tapped < current.from) return { range: single(tapped), blocked: false };

  for (let hour = current.to; hour <= tapped; hour++) {
    if (!open.has(hour)) return { range: current, blocked: true };
  }
  return { range: { from: current.from, to: tapped + 1 }, blocked: false };
}

/**
 * 주소(`?date=&from=&to=`)의 범위를 읽는다. 고를 수 없는 값이면 null(고르지 않은 상태).
 * `to`가 없으면 1시간으로 읽는다.
 */
export function parseRangeSearch(
  search: { date?: unknown; from?: unknown; to?: unknown },
  clock: Clock,
): HourRange | null {
  const date = typeof search.date === 'string' ? search.date : '';
  const from = Number(search.from);
  const to = search.to === undefined ? from + 1 : Number(search.to);

  const today = todayOf(clock);
  const lastDate = addDays(today, POLICY.bookingWindowDays - 1);
  const isKnownDate = isValidKstDate(date) && date >= today && date <= lastDate;
  const isOpenRange =
    Number.isInteger(from) &&
    Number.isInteger(to) &&
    from >= POLICY.openHour &&
    to <= POLICY.closeHour &&
    from < to;
  if (!isKnownDate || !isOpenRange) return null;

  const cutoffAt = slotStartAt(date, from) - minutes(POLICY.webCutoffMinutes);
  if (clock.now() > cutoffAt) return null;
  return { from, to };
}

/** 방의 최소 이용시간 (연습실 1시간, 아트홀 2시간)을 채우는지 */
export function meetsMinHours(range: HourRange, bookingMode: 'instant' | 'inquiry'): boolean {
  return range.to - range.from >= POLICY.minHours[bookingMode];
}
