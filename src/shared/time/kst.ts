/**
 * 한국 시간 계산의 유일한 장소. `new Date()`·`Date.now()`는 이 파일 밖에서 쓰지 않는다 (CLAUDE.md 절대 규칙 2).
 * - 칸: 한국 날짜 문자열 `YYYY-MM-DD` + 정수 시각(hour)
 * - 순간: UTC 밀리초 정수 (`*_at`)
 * 한국은 서머타임이 없어서 UTC+9 고정으로 계산한다.
 */

/** 한국 날짜 `YYYY-MM-DD` */
export type KstDate = string;
/** UTC 밀리초 */
export type UtcMs = number;
/** 지금 시각을 주는 것. 서버는 systemClock, 테스트는 fixedClock을 넘긴다. */
export type Clock = { now(): UtcMs };

const KST_OFFSET_MS = 9 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;
const DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;
const DATE_TIME_PATTERN = /^(\d{4}-\d{2}-\d{2}) (\d{2}):(\d{2})$/;

export const systemClock: Clock = { now: () => Date.now() };

/** 분을 밀리초로 */
export function minutes(count: number): number {
  return count * 60 * 1000;
}

/** 달력에 있는 날짜인지. `2026-12-32`, `2026-02-30`은 아니다 (넘친 날이 다음 달로 넘어가지 않게). */
export function isValidKstDate(date: string): date is KstDate {
  const match = DATE_PATTERN.exec(date);
  if (!match) return false;
  const [y, m, d] = [Number(match[1]), Number(match[2]), Number(match[3])];
  return new Date(Date.UTC(y, m - 1, d)).toISOString().slice(0, 10) === date;
}

function parseDate(date: KstDate): [number, number, number] {
  if (!isValidKstDate(date)) throw new Error('달력에 있는 날짜(YYYY-MM-DD)가 아님');
  const [y, m, d] = date.split('-').map(Number) as [number, number, number];
  return [y, m, d];
}

/** 한국 날짜 + 시각(+분)이 가리키는 순간 */
function kstToUtc(date: KstDate, hour: number, minute = 0): UtcMs {
  const [y, m, d] = parseDate(date);
  return Date.UTC(y, m - 1, d, hour, minute) - KST_OFFSET_MS;
}

/** 시간칸이 시작하는 순간. `slotStartAt('2026-12-06', 14)` = 한국 12/6 14:00 */
export function slotStartAt(date: KstDate, hour: number): UtcMs {
  return kstToUtc(date, hour);
}

/** 순간의 한국 날짜 */
export function kstDateOf(at: UtcMs): KstDate {
  return new Date(at + KST_OFFSET_MS).toISOString().slice(0, 10);
}

/** 순간의 한국 날짜·시·분. 화면에 "18:00까지"처럼 쓸 때 */
export function kstTimeOf(at: UtcMs): { date: KstDate; hour: number; minute: number } {
  const shifted = new Date(at + KST_OFFSET_MS);
  return {
    date: shifted.toISOString().slice(0, 10),
    hour: shifted.getUTCHours(),
    minute: shifted.getUTCMinutes(),
  };
}

/** 시계 기준 한국의 오늘 */
export function todayOf(clock: Clock): KstDate {
  return kstDateOf(clock.now());
}

/** 날짜에 며칠 더하기 (월말·연말·윤년 처리) */
export function addDays(date: KstDate, days: number): KstDate {
  const [y, m, d] = parseDate(date);
  return new Date(Date.UTC(y, m - 1, d) + days * DAY_MS).toISOString().slice(0, 10);
}

/** 테스트용 고정 시계. `fixedClock('2026-12-06 13:00')`은 한국 시각 12/6 13:00에 멈춘 시계다. */
export function fixedClock(kst: string): Clock {
  const match = DATE_TIME_PATTERN.exec(kst);
  if (!match) throw new Error('fixedClock은 "YYYY-MM-DD HH:mm" 형식만 받는다');
  const at = kstToUtc(match[1] as KstDate, Number(match[2]), Number(match[3]));
  return { now: () => at };
}

/** 한국 날짜의 요일. 0 = 일요일 … 6 = 토요일 */
export function weekdayOf(date: KstDate): number {
  const [y, m, d] = parseDate(date);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
}
