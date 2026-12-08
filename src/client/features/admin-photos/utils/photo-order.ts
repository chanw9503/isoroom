/** 순서 바꾸기: 대표로(맨 앞), 한 칸 앞으로, 한 칸 뒤로 */
export type OrderMove = 'cover' | 'forward' | 'back';

/** 사진 하나를 옮긴 새 순서. 더 갈 데가 없으면 그대로 */
export function movedOrder(ids: readonly string[], id: string, move: OrderMove): string[] {
  const from = ids.indexOf(id);
  if (from < 0) return [...ids];
  const to = move === 'cover' ? 0 : move === 'forward' ? from - 1 : from + 1;
  if (to < 0 || to >= ids.length) return [...ids];
  const next = ids.filter((other) => other !== id);
  next.splice(to, 0, id);
  return next;
}
