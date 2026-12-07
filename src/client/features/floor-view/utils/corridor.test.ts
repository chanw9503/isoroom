import { describe, expect, it } from 'vitest';

import { corridorSpot } from './corridor';

describe('복도 글자 자리', () => {
  it('방이 위쪽 반만 차지하면 비어 있는 아래쪽 반의 가운데를 준다', () => {
    // 준비
    const rects = [
      { id: 'a', left: 0, top: 0, width: 50, height: 50 },
      { id: 'b', left: 50, top: 0, width: 50, height: 50 },
    ];
    // 실행·확인
    expect(corridorSpot(rects)).toEqual({ left: 50, top: 75 });
  });

  it('빈 곳이 여러 군데면 가장 넓은 곳을 고른다', () => {
    // 준비: 왼쪽 위 작은 빈칸(20×20)과 오른쪽 세로 긴 빈칸(30×100)
    const rects = [
      { id: 'a', left: 20, top: 0, width: 50, height: 100 },
      { id: 'b', left: 0, top: 20, width: 20, height: 80 },
    ];
    // 실행·확인
    expect(corridorSpot(rects)).toEqual({ left: 85, top: 50 });
  });

  it('방이 지도를 거의 다 채워 빈 곳이 좁으면 글자를 두지 않는다', () => {
    // 준비
    const rects = [
      { id: 'a', left: 0, top: 0, width: 50, height: 100 },
      { id: 'b', left: 50, top: 0, width: 49, height: 100 },
    ];
    // 실행·확인
    expect(corridorSpot(rects)).toBeNull();
  });
});
