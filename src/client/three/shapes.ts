import {
  BoxGeometry,
  CylinderGeometry,
  Group,
  Mesh,
  type BufferGeometry,
  type Material,
  type Object3D,
} from 'three';

/**
 * 방을 만들 때 쓰는 작은 도형 도우미. 여기서 만든 메시는 그대로 그리지 않고
 * room-builder가 재질별로 합친다 (그리기 호출을 줄이려고).
 */
export function box(
  parent: Object3D,
  material: Material,
  [w, h, d]: [number, number, number],
  [x, y, z]: [number, number, number],
) {
  return mesh(parent, new BoxGeometry(w, h, d), material, [x, y, z]);
}

export function cylinder(
  parent: Object3D,
  material: Material,
  [radiusTop, radiusBottom, height, segments = 12]: [number, number, number, number?],
  [x, y, z]: [number, number, number],
) {
  return mesh(parent, new CylinderGeometry(radiusTop, radiusBottom, height, segments), material, [
    x,
    y,
    z,
  ]);
}

export function mesh(
  parent: Object3D,
  geometry: BufferGeometry,
  material: Material,
  [x, y, z]: [number, number, number],
) {
  const object = new Mesh(geometry, material);
  object.position.set(x, y, z);
  parent.add(object);
  return object;
}

/** 위치·회전(y축, 라디안)을 가진 묶음 */
export function group(parent: Object3D, x: number, z: number, rotation = 0, y = 0) {
  const object = new Group();
  object.position.set(x, y, z);
  object.rotation.y = rotation;
  parent.add(object);
  return object;
}
