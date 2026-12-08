import { describe, expect, it } from 'vitest';

import { movedOrder } from './photo-order';

describe('사진 순서 옮기기', () => {
  const ids = ['a', 'b', 'c'];

  it('대표로 하면 맨 앞으로 간다', () => {
    expect(movedOrder(ids, 'c', 'cover')).toEqual(['c', 'a', 'b']);
  });

  it('한 칸 앞으로·뒤로 옮긴다', () => {
    expect(movedOrder(ids, 'b', 'forward')).toEqual(['b', 'a', 'c']);
    expect(movedOrder(ids, 'b', 'back')).toEqual(['a', 'c', 'b']);
  });

  it('더 갈 데가 없거나 없는 사진이면 그대로다', () => {
    expect(movedOrder(ids, 'a', 'forward')).toEqual(ids);
    expect(movedOrder(ids, 'c', 'back')).toEqual(ids);
    expect(movedOrder(ids, 'z', 'cover')).toEqual(ids);
  });
});
