import { describe, expect, it } from 'vitest';

import { describeScene } from './describe-scene';

describe('3D 설명 문장', () => {
  it('방 이름과 악기·가구 개수가 들어간다', () => {
    // 실행
    const text = describeScene('관현악 A', {
      floor: 'oak',
      walls: [],
      items: [
        { kind: 'upright', x: 0.36, z: 1.4, rot: 90 },
        { kind: 'ring', x: 3, z: 1.15, count: 6, radius: 1.35 },
        { kind: 'cello', x: 4.55, z: 0.5 },
        { kind: 'plant', x: 4.6, z: 3.6 },
      ],
    });

    // 확인
    expect(text).toBe(
      '관현악 A 3D 모형. 업라이트 피아노 1대, 첼로 1대, 보면대 6개, 의자 6개가 있어요.',
    );
  });

  it('악기·가구가 없으면 방 이름만 말한다', () => {
    // 실행
    const text = describeScene('빈 방', { floor: 'oak', walls: [], items: [] });

    // 확인
    expect(text).toBe('빈 방 3D 모형.');
  });
});
