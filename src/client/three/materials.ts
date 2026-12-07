import { MeshLambertMaterial } from 'three';

/**
 * 3D 공용 재질. 같은 색은 이 파일의 재질 하나를 같이 쓴다 (.claude/rules/three-3d.md).
 * 색은 M3 시안(https://claude.ai/artifact/SYC3f87rrAwePQLFoiuAQe)에서 고른 "밝은 오크" 조합이고,
 * 재료색 토큰(tokens.css의 oak·scene-*)과 같은 계열이다. 3D 안에서만 쓴다.
 */
export const SCENE_BACKGROUND = '#f6f5f3'; // tokens.css --color-surface

export const materials = {
  floor: new MeshLambertMaterial({ color: '#d2b48c' }),
  floorSeam: new MeshLambertMaterial({ color: '#bf9f76' }),
  plinth: new MeshLambertMaterial({ color: '#e6e1d8' }),
  wall: new MeshLambertMaterial({ color: '#f3f0eb' }),
  wallCap: new MeshLambertMaterial({ color: '#3a3531' }), // tokens.css --color-scene-track
  baseboard: new MeshLambertMaterial({ color: '#e6e1d8' }),
};
