import type { KstDate } from '@shared/time/kst';

/** 이 기기에서 신청한 예약 (내 예약 찾기용). 이름·연락처·이메일은 저장하지 않는다. */
export type RecentBooking = {
  code: string;
  token: string;
  roomName: string;
  date: KstDate;
  startHour: number;
  endHour: number;
};

const KEY = 'isoroom.recent-bookings';
const MAX_SAVED = 10;

/** 기기 저장 공간. 앱 안 브라우저에서 막혀 있으면 null */
export function deviceStorage(): Storage | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

function isRecentBooking(value: unknown): value is RecentBooking {
  if (typeof value !== 'object' || value === null) return false;
  const v = value as Record<string, unknown>;
  return (
    typeof v.code === 'string' &&
    typeof v.token === 'string' &&
    typeof v.roomName === 'string' &&
    typeof v.date === 'string' &&
    typeof v.startHour === 'number' &&
    typeof v.endHour === 'number'
  );
}

/** 최근에 신청한 순서. 저장 공간이 막혔거나 값이 깨졌으면 빈 목록 */
export function listRecentBookings(storage: Storage | null = deviceStorage()): RecentBooking[] {
  if (!storage) return [];
  try {
    const parsed: unknown = JSON.parse(storage.getItem(KEY) ?? '[]');
    return Array.isArray(parsed) ? parsed.filter(isRecentBooking) : [];
  } catch {
    return [];
  }
}

/** 맨 앞에 저장한다 (같은 예약번호는 하나만, 최근 10건). 저장하지 못해도 신청 흐름은 계속된다. */
export function saveRecentBooking(
  booking: RecentBooking,
  storage: Storage | null = deviceStorage(),
): void {
  if (!storage) return;
  const { code, token, roomName, date, startHour, endHour } = booking;
  const next = [
    { code, token, roomName, date, startHour, endHour },
    ...listRecentBookings(storage).filter((b) => b.code !== code),
  ].slice(0, MAX_SAVED);
  try {
    storage.setItem(KEY, JSON.stringify(next));
  } catch {
    // 저장 공간이 가득 찼거나 막힘: 이 기기 목록에만 안 남는다
  }
}
