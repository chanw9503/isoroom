import { Mesh, PlaneGeometry, type Object3D } from 'three';

import type { WallDeco } from '@shared/schemas/room-scene';

import { materials } from './materials';
import { box, cylinder } from './shapes';

/**
 * 벽 장식. parent는 벽 안쪽 면의 한 점(장식 가운데)에 놓인 묶음이고,
 * 묶음 안에서 x는 벽을 따라, z는 방 안쪽으로, y는 바닥에서 위로다.
 */
export function addWallDeco(parent: Object3D, kind: WallDeco['kind'], width: number) {
  DECO[kind](parent, width);
}

const DECO: Record<WallDeco['kind'], (parent: Object3D, width: number) => void> = {
  /** 나무 살 벽 */
  slats(p, w) {
    const h = 2.25;
    box(p, materials.slatGap, [w, h, 0.02], [0, 0.1 + h / 2, 0.01]);
    const count = Math.floor(w / 0.07);
    for (let i = 0; i < count; i++) {
      box(p, materials.slat, [0.03, h, 0.025], [-w / 2 + 0.035 + i * 0.07, 0.1 + h / 2, 0.035]);
    }
  },
  window(p, w) {
    const [h, y] = [1.35, 0.85];
    box(p, materials.glass, [w, h, 0.02], [0, y + h / 2, 0.01]);
    box(p, materials.plinth, [w + 0.08, 0.04, 0.12], [0, y - 0.02, 0.05]);
    const frames: [number, number, number, number][] = [
      [w + 0.06, 0.05, 0, y + h],
      [w + 0.06, 0.05, 0, y],
      [0.05, h, -w / 2, y + h / 2],
      [0.05, h, w / 2, y + h / 2],
      [0.03, h, 0, y + h / 2],
    ];
    for (const [fw, fh, x, fy] of frames) box(p, materials.frame, [fw, fh, 0.05], [x, fy, 0.03]);
  },
  mirror(p, w) {
    const h = 1.9;
    box(p, materials.frame, [w + 0.05, h + 0.05, 0.02], [0, 0.15 + h / 2, 0.01]);
    box(p, materials.mirror, [w, h, 0.01], [0, 0.15 + h / 2, 0.025]);
  },
  /** 액자 (악보 그림) */
  art(p, w) {
    const h = w * 0.7;
    box(p, materials.walnut, [w + 0.06, h + 0.06, 0.03], [0, 1.65, 0.015]);
    box(p, materials.art, [w, h, 0.01], [0, 1.65, 0.035]);
    for (let i = 0; i < 4; i++)
      box(p, materials.matte, [w * 0.8, 0.008, 0.004], [0, 1.55 + i * 0.05, 0.042]);
  },
  /** 무대 뒤 주름 커튼 */
  curtain(p, w) {
    const geometry = new PlaneGeometry(w, 2.4, Math.max(8, Math.round(w * 10)), 1);
    const position = geometry.attributes.position!;
    for (let i = 0; i < position.count; i++) {
      position.setZ(i, 0.08 + Math.sin(position.getX(i) * 14) * 0.05);
    }
    geometry.computeVertexNormals();
    const curtain = new Mesh(geometry, materials.curtain);
    curtain.position.y = 1.35;
    p.add(curtain);
  },
  /** 천장 레일 조명 */
  track(p, w) {
    box(p, materials.wallCap, [w, 0.04, 0.04], [0, 2.42, 0.32]);
    for (let i = 0; i < 3; i++) {
      const x = ((i - 1) * w) / 3.2;
      box(p, materials.wallCap, [0.02, 0.04, 0.3], [x, 2.42, 0.16]);
      cylinder(p, materials.wallCap, [0.045, 0.06, 0.16, 10], [x, 2.33, 0.32]).rotation.x = 0.45;
      cylinder(p, materials.glow, [0.05, 0.05, 0.01, 10], [x, 2.25, 0.36]).rotation.x = 0.45;
    }
  },
};
