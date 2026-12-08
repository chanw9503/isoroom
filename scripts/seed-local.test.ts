import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

import { seedSchema, seedToSql } from './seed-local';

const sample = JSON.parse(readFileSync('seed/lien-musicstudio.json', 'utf8')) as unknown;

describe('리앙 스튜디오 데이터', () => {
  it('샘플 JSON은 형식 검사를 통과한다', () => {
    // 실행 · 확인
    expect(seedSchema.safeParse(sample).success).toBe(true);
  });

  it('방은 6개이고 아트홀만 문의 방식이다', () => {
    // 실행
    const seed = seedSchema.parse(sample);

    // 확인
    expect(seed.rooms).toHaveLength(6);
    expect(seed.rooms.filter((r) => r.bookingMode === 'inquiry').map((r) => r.kind)).toEqual([
      'hall',
    ]);
  });

  it('층 배치에 입구 하나와 방마다 문이 있다', () => {
    // 실행
    const seed = seedSchema.parse(sample);

    // 확인
    const doors = seed.studio.floorLayout.doors;
    expect(doors.filter((d) => d.kind === 'entrance')).toHaveLength(1);
    expect(doors.filter((d) => d.kind === 'room')).toHaveLength(seed.rooms.length);
  });

  it('문 모양이 틀리면 형식 검사에서 막는다', () => {
    // 준비
    const seed = structuredClone(sample) as { studio: { floorLayout: { doors: unknown[] } } };
    seed.studio.floorLayout.doors = [{ x: 1, z: 1, length: 0, axis: 'y', kind: 'room' }];

    // 실행 · 확인
    expect(seedSchema.safeParse(seed).success).toBe(false);
  });

  it('방 id는 업체 id로 시작한다', () => {
    // 실행
    const seed = seedSchema.parse(sample);

    // 확인
    for (const room of seed.rooms) expect(room.id.startsWith(`${seed.studio.id}_`)).toBe(true);
  });

  it('업체 id로 시작하지 않는 방 id는 형식 검사에서 걸린다', () => {
    // 준비
    const seed = seedSchema.parse(sample);
    const broken = { ...seed, rooms: [{ ...seed.rooms[0], id: 'piano-1' }] };

    // 실행 · 확인
    expect(seedSchema.safeParse(broken).success).toBe(false);
  });

  it('방 위치(layout3d)에 폭이 없으면 형식 검사에서 걸린다', () => {
    // 준비
    const seed = seedSchema.parse(sample);
    const [first, ...rest] = seed.rooms;
    const broken = { ...seed, rooms: [{ ...first, layout3d: { x: 0, z: 0, depth: 3 } }, ...rest] };

    // 실행 · 확인
    expect(seedSchema.safeParse(broken).success).toBe(false);
  });

  it('SQL의 작은따옴표는 두 번 써서 안전하게 넣는다', () => {
    // 준비
    const seed = seedSchema.parse(sample);
    const tricky = { ...seed, studio: { ...seed.studio, name: "O'Neil 스튜디오" } };

    // 실행
    const sql = seedToSql(tricky, 1_796_529_600_000);

    // 확인
    expect(sql).toContain("'O''Neil 스튜디오'");
  });

  it('업체 1줄과 방 6줄을 넣는 SQL을 만든다', () => {
    // 준비
    const seed = seedSchema.parse(sample);

    // 실행
    const sql = seedToSql(seed, 1_796_529_600_000);

    // 확인
    expect(sql.match(/INSERT INTO studios/g)).toHaveLength(1);
    expect(sql.match(/INSERT INTO rooms/g)).toHaveLength(6);
  });

  it('방 안 3D 배치(scene)를 scene_3d 칸에 JSON으로 넣는다', () => {
    // 준비
    const seed = seedSchema.parse(sample);
    const [first] = seed.rooms;

    // 실행
    const sql = seedToSql({ ...seed, rooms: [first!] }, 1_796_529_600_000);

    // 확인
    expect(sql).toContain('scene_3d');
    expect(sql).toContain(JSON.stringify(first!.scene).replaceAll("'", "''"));
  });

  it('방 안 3D 배치가 없는 방은 scene_3d를 NULL로 넣는다', () => {
    // 준비
    const seed = seedSchema.parse(sample);
    const [first] = seed.rooms;
    const bare = { ...first!, scene: undefined };

    // 실행
    const sql = seedToSql({ ...seed, rooms: [bare] }, 1_796_529_600_000);

    // 확인
    expect(sql).toMatch(/, NULL, \d+, 1,/);
  });
});
