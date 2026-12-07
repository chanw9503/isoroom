/** 고른 시간 범위. from은 첫 시간칸, to는 끝나는 시각 (19~21시 = { from: 19, to: 21 }) */
export type HourRange = { from: number; to: number };

// 손님 시간 고르기와 사장님 빠른 입력이 같이 쓰는 범위 계산. 화면 표시용이다 (판정은 서버, 절대 규칙 3).

/** 한 번 누른 결과. blocked: 사이에 찬 칸이 있어 늘리지 못함 (짧게 알린다) */
export type RangeTap = { range: HourRange | null; blocked: boolean };

/** 범위의 시간칸들: 19~21시 → [19, 20] (서버에 보내는 hours) */
export function rangeHours(range: HourRange): number[] {
  return Array.from({ length: range.to - range.from }, (_, i) => range.from + i);
}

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
