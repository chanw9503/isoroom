import type { HourCell } from '@client/shared/lib/room-day';

/** 고른 시간이 찬 방의 안내: 찬 칸이 이어진 범위 [start, end)와 그 뒤 첫 빈 시간 */
export type HourNotice = {
  state: 'booked' | 'pending';
  start: number;
  end: number;
  /** 그날 남은 빈 시간이 없으면 null */
  nextFree: number | null;
};

/**
 * 고른 시간이 예약됨·예약 중이면 안내를 만든다 (비었거나 지난 칸이면 null).
 * 시간표에는 예약 번호가 없으므로, 예약 하나를 찾지 않고 같은 상태의 이어진 칸을 하나로 묶는다.
 * 화면 표시용이다 (판정은 서버).
 */
export function hourNotice(cells: readonly HourCell[], hour: number): HourNotice | null {
  const index = cells.findIndex((cell) => cell.hour === hour);
  const state = cells[index]?.state;
  if (state !== 'booked' && state !== 'pending') return null;

  let first = index;
  while (first > 0 && cells[first - 1]?.state === state) first--;
  let last = index;
  while (last < cells.length - 1 && cells[last + 1]?.state === state) last++;

  const end = cells[last]!.hour + 1;
  const nextFree = cells.find((cell) => cell.hour >= end && cell.state === 'free')?.hour ?? null;
  return { state, start: cells[first]!.hour, end, nextFree };
}
