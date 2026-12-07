import { POLICY } from '@shared/constants/policy-defaults';

import type { FloorDay } from '../types';

/**
 * 고른 시간부터 이어서 비어 있는 시간 (PC 지도 작은 카드의 "19:00~22:00 비어 있어요"). 화면 표시용.
 * 고른 시간이 비어 있지 않거나 시간표에 없는 방이면 null.
 */
export function freeRunFrom(
  day: FloorDay,
  roomId: string,
  hour: number,
): { from: number; to: number } | null {
  const hours = day.rooms.find((room) => room.roomId === roomId)?.hours;
  if (!hours) return null;
  const isFree = (h: number) => hours.find((cell) => cell.hour === h)?.state === 'free';
  if (!isFree(hour)) return null;
  let to = hour + 1;
  while (to < POLICY.closeHour && isFree(to)) to += 1;
  return { from: hour, to };
}
