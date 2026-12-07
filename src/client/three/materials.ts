import { Color, DoubleSide, MeshLambertMaterial, MeshStandardMaterial, type Material } from 'three';

/**
 * 3D 공용 재질. 같은 색은 이 파일의 재질 하나를 같이 쓴다 (.claude/rules/three-3d.md).
 * 색은 M3 시안(https://claude.ai/artifact/SYC3f87rrAwePQLFoiuAQe)에서 고른 "밝은 오크" 조합이고,
 * 재료색 토큰(tokens.css의 oak·scene-*)과 같은 계열이다. 3D 안에서만 쓴다.
 * 재질은 앱이 끝날 때까지 두고 쓴다 (방을 바꿔도 dispose하지 않음).
 */
export const SCENE_BACKGROUND = '#f6f5f3'; // tokens.css --color-surface

const lambert = (color: string, extra: { emissive?: string; doubleSide?: boolean } = {}) =>
  new MeshLambertMaterial({
    color,
    emissive: extra.emissive ?? '#000000',
    side: extra.doubleSide ? DoubleSide : undefined,
  });

/** 광택이 필요한 것(피아노, 금속, 첼로)만 Standard */
const glossy = (color: string, roughness: number, metalness = 0) =>
  new MeshStandardMaterial({ color, roughness, metalness, side: DoubleSide });

export const materials = {
  floor: lambert('#d2b48c'),
  floorSeam: lambert('#bf9f76'),
  walnutFloor: lambert('#7a5a3e'),
  walnutSeam: lambert('#664a32'),
  plinth: lambert('#e6e1d8'),
  wall: lambert('#f3f0eb'),
  wallCap: lambert('#3a3531'), // tokens.css --color-scene-track
  slat: lambert('#cdae80'),
  slatGap: lambert('#bc9c6e'),
  piano: glossy('#111113', 0.22),
  ivory: lambert('#f6f2e8'),
  ebony: lambert('#1a1a1c'),
  brass: glossy('#c9a24f', 0.35, 0.8),
  oak: lambert('#c69c6d'),
  walnut: lambert('#5f412b'),
  cushion: lambert('#8a5a44'),
  matte: lambert('#2a2a2d'),
  pot: lambert('#e2dcd1'),
  leaf: lambert('#55804a', { doubleSide: true }),
  shade: lambert('#f3ead8', { emissive: '#6b5a3a', doubleSide: true }),
  glass: lambert('#cfe1ee', { emissive: '#40566a' }),
  frame: lambert('#2d2f33'),
  mirror: glossy('#dfe6ea', 0.08, 0.9),
  art: lambert('#e8ddc9'),
  cello: glossy('#7a3517', 0.35),
  stageTop: lambert('#8a6446'),
  stageFascia: lambert('#1f1d1c'),
  seat: lambert('#415473'),
  curtain: lambert('#2f2b28', { doubleSide: true }),
  glow: lambert('#f3d9a6', { emissive: '#8c6a33' }),
  /** 연주하는 사람 (얼굴 없는 마네킹, M3 시안에서 고름) */
  mannequin: lambert('#d8cfc2'),
  bow: lambert('#3a2a1c'),
} satisfies Record<string, Material>;

const rugCache = new Map<string, { top: MeshLambertMaterial; edge: MeshLambertMaterial }>();

/** 러그 색은 업체 배치에 있어 색마다 재질 하나를 만들어 같이 쓴다 (가장자리는 30% 어둡게) */
export function rugMaterials(color: string) {
  const key = color.toLowerCase();
  let pair = rugCache.get(key);
  if (!pair) {
    const edge = new Color(key).multiplyScalar(0.7);
    pair = { top: lambert(key), edge: new MeshLambertMaterial({ color: edge }) };
    rugCache.set(key, pair);
  }
  return pair;
}

/** 바닥 색 (밝은 오크가 기본) */
export function floorMaterials(floor: 'oak' | 'walnut') {
  return floor === 'walnut'
    ? { floor: materials.walnutFloor, seam: materials.walnutSeam }
    : { floor: materials.floor, seam: materials.floorSeam };
}
