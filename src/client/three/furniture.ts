import {
  ExtrudeGeometry,
  Group,
  Mesh,
  Shape,
  ShapeGeometry,
  SphereGeometry,
  type Object3D,
} from 'three';

import type { PlacedItem, SingleItemKind } from '@shared/room-scene-layout';

import { materials, rugMaterials } from './materials';
import { box, cylinder, group } from './shapes';

/**
 * 가구·악기를 코드로 그린다 (ADR 29). 모양은 M3 시안과 같고, 단위는 미터.
 * 물건마다 자기 자리(item.x, item.z)와 회전으로 parent에 더한다.
 * 의자·보면대·객석 의자는 room-builder가 원점에 하나만 만들어 인스턴스로 복제한다.
 */
export function addItem(parent: Object3D, item: PlacedItem) {
  BUILDERS[item.kind](parent, item);
}

/** 건반: 흰 건반 n개와 검은 건반 */
function keys(p: Object3D, width: number, depth: number, count: number, y: number, z: number) {
  const keyWidth = width / count;
  for (let i = 0; i < count; i++) {
    box(
      p,
      materials.ivory,
      [keyWidth * 0.92, 0.022, depth],
      [-width / 2 + keyWidth * (i + 0.5), y + 0.011, z],
    );
  }
  for (let i = 0; i < count - 1; i++) {
    // 옥타브 안에서 검은 건반이 있는 자리 (도·레·파·솔·라 다음)
    if ([0, 2, 3, 5, 6].includes(i % 7)) {
      box(
        p,
        materials.ebony,
        [keyWidth * 0.55, 0.03, depth * 0.62],
        [-width / 2 + keyWidth * (i + 1), y + 0.03, z - depth * 0.19],
      );
    }
  }
}

function bench(p: Object3D, x: number, z: number) {
  const o = group(p, x, z);
  box(o, materials.ebony, [0.78, 0.07, 0.36], [0, 0.5, 0]);
  box(o, materials.piano, [0.8, 0.06, 0.38], [0, 0.45, 0]);
  for (const [a, c] of [
    [-0.34, -0.14],
    [0.34, -0.14],
    [-0.34, 0.14],
    [0.34, 0.14],
  ] as const) {
    box(o, materials.piano, [0.05, 0.43, 0.05], [a, 0.215, c]);
  }
}

/** 업라이트 피아노 의자가 건반 앞쪽(+z)으로 떨어진 거리 */
export const UPRIGHT_BENCH_OFFSET = 0.29 + 0.8;
/** 그랜드 피아노 의자는 건반 쪽(-z) */
export const GRAND_BENCH_OFFSET = -0.82;

const BUILDERS: Record<SingleItemKind, (parent: Object3D, item: PlacedItem) => void> = {
  upright(g, it) {
    const o = group(g, it.x, it.z, it.rotation);
    const [W, H, D] = [1.48, 1.24, 0.58];
    const P = materials.piano;
    box(o, P, [W, H, D], [0, H / 2, -0.02]);
    box(o, P, [W - 0.1, 0.07, 0.32], [0, 0.69, D / 2 + 0.1]);
    keys(o, W - 0.14, 0.15, 36, 0.725, D / 2 + 0.12);
    for (const side of [-1, 1]) {
      box(o, P, [0.06, 0.1, 0.34], [side * (W / 2 - 0.06), 0.77, D / 2 + 0.1]);
      box(o, P, [0.05, 0.62, 0.06], [side * (W / 2 - 0.06), 0.36, D / 2 + 0.14]);
    }
    box(o, P, [0.62, 0.17, 0.015], [0, 1.0, D / 2 - 0.01]);
    for (const a of [-0.09, 0.09])
      box(o, materials.brass, [0.03, 0.015, 0.09], [a, 0.06, D / 2 + 0.02]);
    if (it.bench !== false) bench(o, 0, UPRIGHT_BENCH_OFFSET);
  },
  grand(g, it) {
    const o = group(g, it.x, it.z, it.rotation, it.y ?? 0);
    const P = materials.piano;
    const s = new Shape();
    s.moveTo(-0.74, 0);
    s.lineTo(0.74, 0);
    s.lineTo(0.74, 0.45);
    s.bezierCurveTo(0.74, 0.95, 0.15, 0.9, 0.05, 1.35);
    s.bezierCurveTo(-0.05, 1.75, -0.3, 1.8, -0.5, 1.78);
    s.bezierCurveTo(-0.7, 1.76, -0.74, 1.6, -0.74, 1.4);
    s.lineTo(-0.74, 0);
    const rim = new Mesh(
      new ExtrudeGeometry(s, { depth: 0.3, bevelEnabled: false, curveSegments: 10 }),
      P,
    );
    rim.rotation.x = Math.PI / 2;
    rim.position.y = 1.0;
    o.add(rim);
    // 열린 뚜껑
    const lidGeometry = new ShapeGeometry(s, 10);
    lidGeometry.rotateX(Math.PI / 2);
    lidGeometry.translate(0.74, 0, 0);
    const pivot = new Group();
    pivot.position.set(-0.74, 1.01, 0);
    pivot.rotation.z = 0.45;
    pivot.add(new Mesh(lidGeometry, P));
    o.add(pivot);
    box(o, materials.ebony, [0.022, 0.6, 0.022], [0.42, 1.24, 0.75]).rotation.z = 0.42;
    box(o, P, [1.52, 0.08, 0.34], [0, 0.68, -0.16]);
    keys(o, 1.38, 0.15, 36, 0.72, -0.18);
    for (const side of [-1, 1]) box(o, P, [0.07, 0.11, 0.34], [side * 0.72, 0.75, -0.16]);
    box(o, P, [0.72, 0.22, 0.015], [0, 1.13, 0.1]).rotation.x = -0.28;
    for (const [a, c] of [
      [-0.62, 0.15],
      [0.62, 0.2],
      [-0.38, 1.55],
    ] as const) {
      cylinder(o, P, [0.055, 0.035, 0.66, 8], [a, 0.36, c]);
    }
    bench(o, 0, GRAND_BENCH_OFFSET);
  },
  stand(g, it) {
    const o = group(g, it.x, it.z, it.rotation);
    cylinder(o, materials.matte, [0.011, 0.011, 1.0, 6], [0, 0.55, 0]);
    for (let i = 0; i < 3; i++) {
      const a = (i * 2 * Math.PI) / 3;
      const leg = cylinder(
        o,
        materials.matte,
        [0.008, 0.008, 0.36, 5],
        [Math.cos(a) * 0.13, 0.06, Math.sin(a) * 0.13],
      );
      leg.rotation.set(Math.sin(a) * 1.25, 0, -Math.cos(a) * 1.25);
    }
    const desk = group(o, 0, 0, 0, 1.12);
    desk.rotation.x = -0.32;
    box(desk, materials.matte, [0.48, 0.3, 0.008], [0, 0, 0]);
    box(desk, materials.matte, [0.48, 0.012, 0.05], [0, -0.15, 0.025]);
  },
  chair(g, it) {
    const o = group(g, it.x, it.z, it.rotation);
    box(o, materials.cushion, [0.44, 0.07, 0.42], [0, 0.47, 0.01]);
    box(o, materials.oak, [0.46, 0.03, 0.44], [0, 0.42, 0]);
    box(o, materials.oak, [0.42, 0.26, 0.03], [0, 0.74, -0.2]).rotation.x = 0.1;
    for (const [a, c] of [
      [-0.19, -0.18],
      [0.19, -0.18],
      [-0.19, 0.18],
      [0.19, 0.18],
    ] as const) {
      cylinder(o, materials.oak, [0.017, 0.014, 0.42, 6], [a, 0.21, c]);
    }
    for (const a of [-0.19, 0.19])
      cylinder(o, materials.oak, [0.015, 0.015, 0.32, 6], [a, 0.6, -0.2]);
  },
  seat(g, it) {
    const o = group(g, it.x, it.z, it.rotation);
    box(o, materials.seat, [0.48, 0.1, 0.44], [0, 0.43, 0.02]);
    box(o, materials.seat, [0.48, 0.6, 0.08], [0, 0.78, -0.21]).rotation.x = 0.12;
    for (const side of [-1, 1]) box(o, materials.matte, [0.05, 0.62, 0.5], [side * 0.27, 0.31, 0]);
  },
  stage(g, it) {
    const [w, d] = [it.w ?? 1, it.d ?? 1];
    box(g, materials.stageFascia, [w, 0.31, d], [it.x, 0.155, it.z]);
    box(g, materials.stageTop, [w, 0.04, d], [it.x, 0.33, it.z]);
    // 오르는 계단
    box(
      g,
      materials.stageFascia,
      [0.9, 0.15, 0.4],
      [it.x + w / 2 - 0.6, 0.075, it.z + d / 2 + 0.2],
    );
  },
  rug(g, it) {
    const [w, d] = [it.w ?? 1, it.d ?? 1];
    const { top, edge } = rugMaterials(it.color ?? '#8d8478');
    box(g, top, [w, 0.012, d], [it.x, 0.006, it.z]);
    const edges: [number, number, number, number][] = [
      [w, 0.05, 0, d / 2 - 0.025],
      [w, 0.05, 0, -d / 2 + 0.025],
      [0.05, d, w / 2 - 0.025, 0],
      [0.05, d, -w / 2 + 0.025, 0],
    ];
    for (const [a, b, ox, oz] of edges) box(g, edge, [a, 0.014, b], [it.x + ox, 0.008, it.z + oz]);
  },
  plant(g, it) {
    const o = group(g, it.x, it.z, 1.3);
    o.scale.setScalar(it.scale ?? 1);
    cylinder(o, materials.pot, [0.15, 0.11, 0.34, 12], [0, 0.17, 0]);
    cylinder(o, materials.walnut, [0.012, 0.016, 0.9, 5], [0, 0.75, 0]);
    for (let i = 0; i < 12; i++) {
      const a = i * 2.4;
      const leaf = new Mesh(new SphereGeometry(1, 6, 4), materials.leaf);
      leaf.scale.set(0.12, 0.012, 0.2);
      leaf.position.set(Math.cos(a) * 0.16, 0.55 + i * 0.06, Math.sin(a) * 0.16);
      leaf.rotation.set(0.5, -a, 0.3);
      o.add(leaf);
    }
  },
  lamp(g, it) {
    const o = group(g, it.x, it.z);
    cylinder(o, materials.matte, [0.14, 0.15, 0.025, 12], [0, 0.012, 0]);
    cylinder(o, materials.matte, [0.012, 0.012, 1.45, 5], [0, 0.74, 0]);
    cylinder(o, materials.shade, [0.15, 0.21, 0.28, 14], [0, 1.5, 0]);
  },
  speaker(g, it) {
    const o = group(g, it.x, it.z, it.rotation + Math.PI);
    cylinder(o, materials.matte, [0.018, 0.018, 1.1, 6], [0, 0.88, 0]);
    box(o, materials.matte, [0.34, 0.55, 0.3], [0, 1.68, 0]);
  },
  cello(g, it) {
    const o = group(g, it.x, it.z, it.rotation + 0.6);
    const body = group(o, 0, 0, 0, 0.12);
    body.rotation.x = -0.12;
    for (const [y, sx, sy, sz] of [
      [0.42, 0.24, 0.24, 0.1],
      [0.74, 0.2, 0.2, 0.09],
    ] as const) {
      const bout = new Mesh(new SphereGeometry(1, 12, 8), materials.cello);
      bout.scale.set(sx, sy, sz);
      bout.position.set(0, y, 0);
      body.add(bout);
    }
    box(body, materials.ebony, [0.05, 0.62, 0.035], [0, 1.18, 0.09]);
  },
};
