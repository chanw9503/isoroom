import { weekdayOf, type KstDate } from '@shared/time/kst';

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
