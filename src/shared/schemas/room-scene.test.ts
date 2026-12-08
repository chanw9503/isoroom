import { describe, expect, it } from 'vitest';

import seed from '../../../seed/lien-musicstudio.json';
import { roomSceneSchemaFor, type RoomScene } from './room-scene';

const SMALL_ROOM = { width: 3, depth: 3 };

/** 3×3 방에 업라이트 피아노 하나만 있는 배치 */
function pianoRoom(over: Partial<RoomScene> = {}): RoomScene {
  return {
    floor: 'oak',
    door: { wall: 'W', at: 2.1, width: 0.85 },
    walls: [{ wall: 'N', kind: 'track', at: 1.5, width: 2.6 }],
    items: [{ kind: 'upright', x: 1.45, z: 0.36, rot: 0 }],
    ...over,
  };
}

describe('방 배치 스키마', () => {
  it('정해진 물건 종류로 만든 방 안 배치는 통과한다', () => {
    // 실행
    const result = roomSceneSchemaFor(SMALL_ROOM).safeParse(pianoRoom());

    // 확인
    expect(result.success).toBe(true);
  });

  it('정해진 목록에 없는 물건 종류는 거절한다', () => {
    // 준비
    const scene = { ...pianoRoom(), items: [{ kind: 'sofa', x: 1, z: 1 }] };

    // 실행
    const result = roomSceneSchemaFor(SMALL_ROOM).safeParse(scene);

    // 확인
    expect(result.success).toBe(false);
  });

  it('정해진 목록에 없는 벽 장식은 거절한다', () => {
    // 준비
    const scene = { ...pianoRoom(), walls: [{ wall: 'N', kind: 'neon', at: 1, width: 1 }] };

    // 실행
    const result = roomSceneSchemaFor(SMALL_ROOM).safeParse(scene);

    // 확인
    expect(result.success).toBe(false);
  });

  it('방 밖 좌표에 놓인 물건은 거절하고 그 물건을 가리킨다', () => {
    // 준비: 3×3 방인데 의자가 x 3.5에 있다
    const scene = pianoRoom({
      items: [
        { kind: 'upright', x: 1.45, z: 0.36 },
        { kind: 'chair', x: 3.5, z: 1 },
      ],
    });

    // 실행
    const result = roomSceneSchemaFor(SMALL_ROOM).safeParse(scene);

    // 확인
    expect(result.success).toBe(false);
    expect(result.error?.issues[0]?.path).toEqual(['items', 1]);
  });

  it('크기가 있는 물건(러그·무대)은 가장자리까지 방 안이어야 한다', () => {
    // 준비: 가운데는 방 안이지만 2.4m 러그가 오른쪽으로 0.2m 넘친다
    const scene = pianoRoom({
      items: [{ kind: 'rug', x: 2, z: 1.5, w: 2.4, d: 1, color: '#8d8478' }],
    });

    // 실행
    const result = roomSceneSchemaFor(SMALL_ROOM).safeParse(scene);

    // 확인
    expect(result.success).toBe(false);
  });

  it('줄여 쓴 객석이 펼쳐서 방을 넘으면 거절한다', () => {
    // 준비: 10칸 객석은 폭이 6m 가까이 된다
    const scene = pianoRoom({ items: [{ kind: 'seats', x: 1.5, z: 0.5, cols: 10, rows: 1 }] });

    // 실행
    const result = roomSceneSchemaFor(SMALL_ROOM).safeParse(scene);

    // 확인
    expect(result.success).toBe(false);
  });

  it('벽 장식과 문은 벽 길이 안에 있어야 한다', () => {
    // 준비: 3m 벽 끝에서 1m 문이 반쯤 넘친다
    const scene = pianoRoom({ door: { wall: 'N', at: 2.8, width: 1 } });

    // 실행
    const result = roomSceneSchemaFor(SMALL_ROOM).safeParse(scene);

    // 확인
    expect(result.success).toBe(false);
    expect(result.error?.issues[0]?.path).toEqual(['door']);
  });

  it('업체 JSON의 샘플 방 6개 배치가 모두 스키마를 통과한다', () => {
    // 준비
    const rooms = seed.rooms;

    // 실행
    const failures = rooms.filter(
      (room) => !roomSceneSchemaFor(room.layout3d).safeParse(room.scene).success,
    );

    // 확인
    expect(rooms).toHaveLength(6);
    expect(failures.map((room) => room.id)).toEqual([]);
  });
});
