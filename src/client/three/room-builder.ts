import {
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  Object3D,
  Quaternion,
  Vector3,
  type BufferGeometry,
  type Material,
} from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

import { expandItems, type PlacedItem, type SingleItemKind } from '@shared/room-scene-layout';
import type { RoomScene, RoomSize } from '@shared/schemas/room-scene';

import { addItem } from './furniture';
import { addRoomShell } from './room-shell';

/** 여러 개 놓이는 작은 물건: 하나만 만들어 인스턴스로 복제한다 */
const INSTANCED_KINDS = new Set<SingleItemKind>(['chair', 'stand', 'seat']);

/**
 * 배치 데이터로 방 하나를 만든다.
 * - 바닥·벽·움직이지 않는 가구는 재질별로 합쳐 재질 하나에 메시 하나 (그리기 한 번)
 * - 의자·보면대·객석 의자는 종류·재질별 InstancedMesh 하나
 * 결과를 버릴 때는 disposeRoom (재질은 공용이라 지우지 않음).
 */
export function buildRoom(scene: RoomScene, size: RoomSize): Group {
  const room = new Group();
  room.name = 'room';
  const placed = expandItems(scene.items);

  const statics = new Group();
  addRoomShell(statics, scene, size);
  for (const item of placed) {
    if (!INSTANCED_KINDS.has(item.kind)) addItem(statics, item);
  }
  for (const [material, geometry] of bakeGroups(statics)) room.add(new Mesh(geometry, material));

  for (const kind of INSTANCED_KINDS) {
    const copies = placed.filter((item) => item.kind === kind);
    if (copies.length > 0) addInstances(room, kind, copies);
  }
  return room;
}

/** 원점에 하나 만든 물건을 자리마다 복제한다 (재질마다 InstancedMesh 하나) */
function addInstances(room: Group, kind: SingleItemKind, copies: PlacedItem[]) {
  const template = new Group();
  addItem(template, { kind, x: 0, z: 0, rotation: 0 });
  const matrix = new Matrix4();
  const rotation = new Quaternion();
  const up = new Vector3(0, 1, 0);
  const one = new Vector3(1, 1, 1);
  const position = new Vector3();
  for (const [material, geometry] of bakeGroups(template)) {
    const instances = new InstancedMesh(geometry, material, copies.length);
    copies.forEach((item, i) => {
      rotation.setFromAxisAngle(up, item.rotation);
      instances.setMatrixAt(
        i,
        matrix.compose(position.set(item.x, item.y ?? 0, item.z), rotation, one),
      );
    });
    instances.instanceMatrix.needsUpdate = true;
    instances.computeBoundingSphere();
    room.add(instances);
  }
}

/**
 * 묶음 안의 메시를 재질별로 하나의 도형으로 합친다. 위치·법선만 남긴다 (텍스처 없음).
 * 원래 도형은 지운다.
 */
export function bakeGroups(root: Object3D): [Material, BufferGeometry][] {
  root.updateMatrixWorld(true);
  const toRoot = root.matrixWorld.clone().invert();
  const local = new Matrix4();
  const byMaterial = new Map<Material, BufferGeometry[]>();
  root.traverse((object) => {
    if (!(object instanceof Mesh)) return;
    const source = object.geometry as BufferGeometry;
    const geometry = source.index ? source.toNonIndexed() : source.clone();
    for (const name of Object.keys(geometry.attributes)) {
      if (name !== 'position' && name !== 'normal') geometry.deleteAttribute(name);
    }
    geometry.applyMatrix4(local.multiplyMatrices(toRoot, object.matrixWorld));
    const material = object.material as Material;
    const list = byMaterial.get(material) ?? [];
    list.push(geometry);
    byMaterial.set(material, list);
    source.dispose();
  });
  return [...byMaterial].map(([material, parts]) => {
    const merged = mergeGeometries(parts, false);
    for (const part of parts) part.dispose();
    if (!merged) throw new Error('방 도형을 합치지 못했다');
    merged.computeBoundingSphere();
    return [material, merged];
  });
}

/** 방을 버릴 때 도형만 지운다 (재질은 공용) */
export function disposeRoom(room: Object3D) {
  room.traverse((object) => {
    if (object instanceof Mesh) (object.geometry as BufferGeometry).dispose();
    if (object instanceof InstancedMesh) object.dispose();
  });
}

/** 그리기 호출 수와 삼각형 수 (예산 검사용). 인스턴스는 그리기 한 번에 삼각형 × 개수 */
export function sceneStats(root: Object3D) {
  let drawCalls = 0;
  let triangles = 0;
  root.traverse((object) => {
    if (!(object instanceof Mesh)) return;
    const geometry = object.geometry as BufferGeometry;
    const vertices = geometry.index
      ? geometry.index.count
      : (geometry.attributes.position?.count ?? 0);
    const copies = object instanceof InstancedMesh ? object.count : 1;
    drawCalls += 1;
    triangles += (vertices / 3) * copies;
  });
  return { drawCalls, triangles: Math.round(triangles) };
}
