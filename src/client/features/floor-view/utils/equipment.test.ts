import { describe, expect, it } from 'vitest';

import { equipmentIcons } from './equipment';

describe('악기 아이콘', () => {
  it('"보면대 6개"는 보면대 아이콘 ×6이다', () => {
    expect(equipmentIcons(['보면대 6개'])).toEqual([
      { kind: 'stand', label: '보면대 6개', count: 6 },
    ]);
  });

  it('피아노와 음향 콘솔은 개수 없이 하나다', () => {
    expect(equipmentIcons(['업라이트 피아노', '그랜드 피아노', '음향 콘솔'])).toEqual([
      { kind: 'upright', label: '업라이트 피아노', count: 1 },
      { kind: 'grand', label: '그랜드 피아노', count: 1 },
      { kind: 'console', label: '음향 콘솔', count: 1 },
    ]);
  });

  it('모르는 항목(의자 40개)은 아이콘 없이 넘긴다', () => {
    expect(equipmentIcons(['의자 40개', '업라이트 피아노'])).toEqual([
      { kind: 'upright', label: '업라이트 피아노', count: 1 },
    ]);
  });
});
