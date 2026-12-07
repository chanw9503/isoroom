/** 이만큼(px) 넘게 움직이면 누름이 아니라 끌기·스크롤이다 */
export const TAP_SLOP_PX = 8;

type Point = { x: number; y: number };

/** 손가락(또는 마우스)을 누른 곳과 뗀 곳이 가까우면 누름 */
export function isTap(start: Point, end: Point) {
  return Math.hypot(end.x - start.x, end.y - start.y) <= TAP_SLOP_PX;
}
