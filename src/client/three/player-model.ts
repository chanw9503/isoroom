import {
  BoxGeometry,
  CapsuleGeometry,
  CylinderGeometry,
  Group,
  Mesh,
  SphereGeometry,
  type BufferGeometry,
  type Material,
  type Object3D,
} from 'three';

import { materials } from './materials';
import type { PlayerPlacement, PlayerPose } from './player-pose';
import { bakeGroups } from './room-builder';

/**
 * 연주하는 사람 (ADR 29). 뼈대 없이 자세 세 개를 만들어 재질별로 합치고,
 * 첫 자세 도형에 나머지 두 자세를 모프로 넣어 그 사이를 오간다. 얼굴 없는 마네킹.
 */

/** 관절 각도 (라디안). L·R은 [어깨 앞뒤, 어깨 벌림, 팔꿈치] */
type Pose = {
  hip: number;
  thigh: number;
  shin: number;
  lean: number;
  tilt?: number;
  head?: number;
  violin?: boolean;
  L: [number, number, number];
  R: [number, number, number];
};

const SEATED = { hip: 0.53, thigh: Math.PI / 2 - 0.05, shin: -Math.PI / 2 + 0.05 };
const STANDING = { hip: 0.92, thigh: 0, shin: 0, violin: true };

/** 자세 세 개 (M3 시안 값) */
const POSES: Record<PlayerPose, [Pose, Pose, Pose]> = {
  pianist: [
    { ...SEATED, lean: -0.12, head: -0.15, L: [0.55, 0.18, 0.95], R: [0.55, 0.18, 0.95] },
    { ...SEATED, lean: -0.2, tilt: 0.06, head: -0.28, L: [0.75, 0.32, 0.7], R: [0.5, 0.08, 1.05] },
    {
      ...SEATED,
      lean: -0.06,
      tilt: -0.07,
      head: -0.05,
      L: [0.45, 0.06, 1.1],
      R: [0.72, 0.34, 0.72],
    },
  ],
  violinist: [
    { ...STANDING, lean: 0.02, head: -0.25, L: [1.25, 0.5, 1.55], R: [0.9, 0.1, 0.9] },
    { ...STANDING, lean: 0.04, tilt: 0.05, head: -0.3, L: [1.25, 0.5, 1.55], R: [0.5, 0.55, 1.4] },
    {
      ...STANDING,
      lean: -0.02,
      tilt: -0.04,
      head: -0.2,
      L: [1.2, 0.45, 1.6],
      R: [1.15, -0.1, 0.6],
    },
  ],
};

/** 관절 하나와 그 아래 팔다리. 끝 관절(다음 마디가 붙는 곳)을 돌려준다 */
function limb(parent: Object3D, length: number, radius: number, rx: number, rz = 0) {
  const joint = new Group();
  joint.rotation.set(rx, 0, rz);
  parent.add(joint);
  const geometry = new CapsuleGeometry(radius, Math.max(0.01, length - 2 * radius), 3, 8);
  geometry.translate(0, -length / 2, 0);
  joint.add(new Mesh(geometry, materials.mannequin));
  const end = new Group();
  end.position.y = -length;
  joint.add(end);
  return end;
}

function body(pose: Pose): Group {
  const root = new Group();
  const pelvis = new Group();
  pelvis.position.set(0, pose.hip, 0);
  root.add(pelvis);
  for (const side of [-1, 1]) {
    const hip = new Group();
    hip.position.x = side * 0.1;
    pelvis.add(hip);
    limb(limb(hip, 0.44, 0.065, pose.thigh), 0.45, 0.055, pose.shin);
  }
  const torso = new Group();
  torso.rotation.set(pose.lean, 0, pose.tilt ?? 0);
  pelvis.add(torso);
  const chest = new CapsuleGeometry(0.15, 0.3, 3, 10);
  chest.scale(1, 1, 0.7);
  chest.translate(0, 0.28, 0);
  torso.add(new Mesh(chest, materials.mannequin));
  const head = new Group();
  head.position.y = 0.62;
  head.rotation.x = pose.head ?? 0;
  torso.add(head);
  head.add(new Mesh(new SphereGeometry(0.1, 12, 10), materials.mannequin));

  for (const side of [-1, 1]) {
    const shoulder = new Group();
    shoulder.position.set(side * 0.2, 0.5, 0);
    torso.add(shoulder);
    const [forward, spread, elbowBend] = side < 0 ? pose.L : pose.R;
    const elbow = limb(shoulder, 0.3, 0.048, forward, side * spread);
    const wrist = limb(elbow, 0.27, 0.04, elbowBend);
    wrist.add(new Mesh(new SphereGeometry(0.045, 8, 6), materials.mannequin));
    if (pose.violin && side < 0) {
      const violin = new Mesh(new BoxGeometry(0.2, 0.05, 0.38), materials.cello);
      violin.position.set(0.12, 0.02, 0.1);
      violin.rotation.set(0, 0.9, 0);
      wrist.add(violin);
    }
    if (pose.violin && side > 0) {
      const bow = new Mesh(new CylinderGeometry(0.006, 0.006, 0.7, 4), materials.bow);
      bow.rotation.z = Math.PI / 2;
      bow.position.x = -0.2;
      wrist.add(bow);
    }
  }
  return root;
}

/**
 * 연주하는 사람 묶음. 메시마다 morphTargetInfluences [자세 1, 자세 2]를 바꾸면 움직인다.
 * 버릴 때는 disposeRoom으로 도형을 지운다.
 */
export function buildPlayer(placement: PlayerPlacement): { group: Group; meshes: Mesh[] } {
  const [first, ...others] = POSES[placement.pose].map((pose) => bakeGroups(body(pose)));
  const group = new Group();
  group.position.set(placement.x, placement.y, placement.z);
  group.rotation.y = placement.rotation;
  const meshes = first!.map(([material, geometry], i): Mesh => {
    const targets = others.map((baked) => baked[i]![1]);
    geometry.morphAttributes.position = targets.map((g) => g.attributes.position!);
    geometry.morphAttributes.normal = targets.map((g) => g.attributes.normal!);
    const mesh = new Mesh(geometry as BufferGeometry, material as Material);
    mesh.morphTargetInfluences = [0, 0];
    group.add(mesh);
    return mesh;
  });
  return { group, meshes };
}
