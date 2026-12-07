import type { MapRect } from './map-rects';

/** 지도를 이만큼 잘게 나눠 빈 칸을 찾는다 (1칸 = 2%) */
const GRID = 50;
/** 빈 곳이 지도의 이만큼(넓이 비율)보다 좁으면 글자를 두지 않는다 */
const MIN_AREA_RATIO = 0.04;

/**
 * "복도" 글자를 둘 자리: 방이 없는 가장 넓은 직사각형의 가운데 (지도 대비 %). 화면 표시용.
 * 층 배치에는 복도가 따로 없어서 방 사이 빈 곳을 복도로 본다.
 */
export function corridorSpot(rects: readonly MapRect[]): { left: number; top: number } | null {
  const cell = 100 / GRID;
  const isEmpty = (col: number, row: number) => {
    const x = (col + 0.5) * cell;
    const y = (row + 0.5) * cell;
    return !rects.some(
      (r) => x > r.left && x < r.left + r.width && y > r.top && y < r.top + r.height,
    );
  };

  // 줄마다 위로 이어진 빈 칸 높이를 쌓고, 그 막대들로 만들 수 있는 가장 넓은 직사각형을 찾는다
  const heights = Array.from({ length: GRID }, () => 0);
  let best = { area: 0, col: 0, row: 0, width: 0, height: 0 };
  for (let row = 0; row < GRID; row++) {
    for (let col = 0; col < GRID; col++) heights[col] = isEmpty(col, row) ? heights[col]! + 1 : 0;
    for (let start = 0; start < GRID; start++) {
      let minHeight = Infinity;
      for (let end = start; end < GRID && heights[end]! > 0; end++) {
        minHeight = Math.min(minHeight, heights[end]!);
        const area = minHeight * (end - start + 1);
        if (area > best.area) {
          best = {
            area,
            col: start,
            row: row - minHeight + 1,
            width: end - start + 1,
            height: minHeight,
          };
        }
      }
    }
  }

  if (best.area < MIN_AREA_RATIO * GRID * GRID) return null;
  return {
    left: (best.col + best.width / 2) * cell,
    top: (best.row + best.height / 2) * cell,
  };
}
