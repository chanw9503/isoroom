import { describe, expect, it } from 'vitest';

import { DOOR_HEIGHT, WALL_HEIGHT, shellWalls, wallPieces } from './room-shell';

describe('방 벽', () => {
  it('문이 없는 벽은 벽 길이 전체를 한 덩어리로 세운다', () => {
    // 실행
    const pieces = wallPieces(0, 3);

    // 확인
    expect(pieces).toEqual([{ start: 0, end: 3, bottom: 0, top: WALL_HEIGHT }]);
  });

  it('문이 있는 벽은 문 너비만큼 비우고 문 위 벽을 남긴다', () => {
    // 준비: 3m 벽 가운데 1.5m 지점에 0.9m 문
    const door = { at: 1.5, width: 0.9 };

    // 실행
    const pieces = wallPieces(0, 3, door);

    // 확인
    const [left, right] = [1.5 - 0.45, 1.5 + 0.45];
    const below = pieces.filter((p) => p.bottom < DOOR_HEIGHT);
    expect(below.every((p) => p.end <= left + 1e-9 || p.start >= right - 1e-9)).toBe(true);
    expect(below.map((p) => [p.start, p.end])).toEqual([
      [0, left],
      [right, 3],
    ]);
    expect(pieces).toContainEqual({
      start: left,
      end: right,
      bottom: DOOR_HEIGHT,
      top: WALL_HEIGHT,
    });
  });

  it('문이 벽 끝에 붙어 있으면 그쪽 조각은 만들지 않는다', () => {
    // 실행
    const pieces = wallPieces(0, 3, { at: 0.45, width: 0.9 });

    // 확인
    expect(pieces.filter((p) => p.end - p.start <= 0)).toEqual([]);
    expect(pieces).toHaveLength(2);
  });

  it('카메라 쪽 두 벽(앞·오른쪽)은 만들지 않고 뒤쪽(N)과 왼쪽(W) 벽만 세운다', () => {
    // 실행
    const walls = shellWalls({ width: 5, depth: 4 });

    // 확인
    expect(new Set(walls.map((w) => w.wall))).toEqual(new Set(['N', 'W']));
  });

  it('문은 정한 벽에만 뚫린다', () => {
    // 실행
    const walls = shellWalls({ width: 5, depth: 4 }, { wall: 'W', at: 3, width: 0.9 });

    // 확인
    expect(walls.filter((w) => w.wall === 'N')).toHaveLength(1);
    expect(walls.filter((w) => w.wall === 'W')).toHaveLength(3);
  });
});
