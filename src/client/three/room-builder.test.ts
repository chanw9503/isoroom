import type { RoomScene } from '@shared/schemas/room-scene';
import { InstancedMesh, Mesh, type Material } from 'three';
import { describe, expect, it } from 'vitest';

import seed from '../../../seed/lien-musicstudio.json';
import { BUDGETS } from './budgets';
import { buildRoom, sceneStats } from './room-builder';

const SIZE = { width: 5, depth: 4 };

function scene(items: RoomScene['items']): RoomScene {
  return { floor: 'oak', walls: [], items };
}

function meshes(root: ReturnType<typeof buildRoom>) {
  const list: Mesh[] = [];
  root.traverse((object) => {
    if (object instanceof Mesh) list.push(object);
  });
  return list;
}

describe('방 만들기', () => {
  it('같은 종류의 의자·보면대는 개수와 상관없이 한 묶음(인스턴스)으로 그린다', () => {
    // 준비
    const items: RoomScene['items'] = [
      { kind: 'chair', x: 1, z: 1 },
      { kind: 'chair', x: 2, z: 1 },
      { kind: 'chair', x: 3, z: 1 },
      { kind: 'stand', x: 1, z: 2 },
      { kind: 'stand', x: 2, z: 2 },
    ];

    // 실행
    const room = buildRoom(scene(items), SIZE);

    // 확인
    const instanced = meshes(room).filter((m): m is InstancedMesh => m instanceof InstancedMesh);
    expect(instanced.length).toBeGreaterThan(0);
    expect(new Set(instanced.map((m) => m.count))).toEqual(new Set([3, 2]));
    const fewer = buildRoom(scene(items.slice(0, 1)), SIZE);
    expect(sceneStats(room).drawCalls - sceneStats(fewer).drawCalls).toBe(
      instanced.filter((m) => m.count === 2).length,
    );
  });

  it('움직이지 않는 물건은 재질별로 합쳐 재질 하나에 그리기 한 번이다', () => {
    // 준비: 피아노 두 대, 러그, 화분, 조명은 모두 움직이지 않는다
    const items: RoomScene['items'] = [
      { kind: 'upright', x: 1, z: 0.4 },
      { kind: 'upright', x: 3.5, z: 0.4 },
      { kind: 'plant', x: 4.6, z: 3.6 },
      { kind: 'lamp', x: 0.4, z: 3.6 },
    ];

    // 실행
    const room = buildRoom(scene(items), SIZE);

    // 확인
    const merged = meshes(room).filter((m) => !(m instanceof InstancedMesh));
    const materials = merged.map((m) => m.material as Material);
    expect(new Set(materials).size).toBe(materials.length);
  });

  it('물건을 더 놓아도 같은 재질이면 그리기 호출은 늘지 않는다', () => {
    // 준비
    const one = scene([{ kind: 'upright', x: 1, z: 0.4 }]);
    const two = scene([
      { kind: 'upright', x: 1, z: 0.4 },
      { kind: 'upright', x: 3.5, z: 0.4 },
    ]);

    // 실행
    const [a, b] = [buildRoom(one, SIZE), buildRoom(two, SIZE)];

    // 확인
    expect(sceneStats(b).drawCalls).toBe(sceneStats(a).drawCalls);
    expect(sceneStats(b).triangles).toBeGreaterThan(sceneStats(a).triangles);
  });

  it.each(seed.rooms.map((room) => [room.name, room] as const))(
    '샘플 방 "%s"는 저사양 예산(그리기 호출 30, 삼각형 6만) 안이다',
    (_name, room) => {
      // 실행
      const stats = sceneStats(buildRoom(room.scene as RoomScene, room.layout3d));

      // 확인
      expect(stats.drawCalls).toBeLessThanOrEqual(BUDGETS.low.drawCalls);
      expect(stats.triangles).toBeLessThanOrEqual(BUDGETS.low.triangles);
    },
  );
});
