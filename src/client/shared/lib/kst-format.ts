import {
  addDays,
  kstTimeOf,
  minutes,
  todayOf,
  weekdayOf,
  type Clock,
  type KstDate,
  type UtcMs,
} from '@shared/time/kst';

// 화면 표기: `12월 7일 (월)`, `19:00` (ADR 23)

export const WEEKDAY_SHORT = ['일', '월', '화', '수', '목', '금', '토'] as const;

/** `12월 7일` */
export function monthDayLabel(date: KstDate): string {
  const [, month, day] = date.split('-').map(Number);
  return `${month}월 ${day}일`;
}

/** `12월 7일 (월)` */
export function dateLabel(date: KstDate): string {
  return `${monthDayLabel(date)} (${WEEKDAY_SHORT[weekdayOf(date)]})`;
}

/** 스크린리더용 `12월 7일 월요일` */
export function dateSpokenLabel(date: KstDate): string {
  return `${monthDayLabel(date)} ${WEEKDAY_SHORT[weekdayOf(date)]}요일`;
}

/** `19:00` */
export function hourLabel(hour: number): string {
  return `${String(hour).padStart(2, '0')}:00`;
}

/** `18:30` */
function clockLabel(hour: number, minute: number): string {
  return `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
}

/**
 * 입금 기한: `오늘 18:00까지`, `내일 10:00까지`, `12월 9일 (수) 10:00까지`.
 * `omitToday`면 오늘은 `18:00까지` (남은 시간과 함께 쓸 때)
 */
export function deadlineLabel(
  clock: Clock,
  at: UtcMs,
  { omitToday = false }: { omitToday?: boolean } = {},
): string {
  const { date, hour, minute } = kstTimeOf(at);
  const today = todayOf(clock);
  const time = `${clockLabel(hour, minute)}까지`;
  if (date === today) return omitToday ? time : `오늘 ${time}`;
  return `${date === addDays(today, 1) ? '내일' : dateLabel(date)} ${time}`;
}

/** 남은 시간: `1시간 40분 남음`, `40분 남음`. 1분 미만은 1분으로 올린다. 지났으면 null */
export function remainingLabel(clock: Clock, at: UtcMs): string | null {
  const left = at - clock.now();
  return left <= 0 ? null : leftLabel(left);
}

/** 남은 밀리초를 `1시간 40분 남음`으로 (0보다 커야 한다). 1분 미만은 1분으로 올린다 */
export function leftLabel(left: number): string {
  const total = Math.ceil(left / minutes(1));
  const hours = Math.floor(total / 60);
  const rest = total % 60;
  if (hours === 0) return `${rest}분 남음`;
  return rest === 0 ? `${hours}시간 남음` : `${hours}시간 ${rest}분 남음`;
}
