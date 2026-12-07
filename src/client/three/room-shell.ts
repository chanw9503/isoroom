import type { Object3D } from 'three';

import type { RoomScene, RoomSize, SceneDoor } from '@shared/schemas/room-scene';

import { floorMaterials, materials } from './materials';
import { box, cylinder, group } from './shapes';
import { addWallDeco } from './wall-deco';

export const WALL_HEIGHT = 2.6;
export const DOOR_HEIGHT = 2.05;
const WALL_THICKNESS = 0.12;
const FLOOR_THICKNESS = 0.06;
const PLINTH_MARGIN = 0.15;
const SEAM_SPACING = 0.18;

/** 벽 한 조각: 벽을 따라 start~end, 높이 bottom~top (미터) */
export type WallPiece = { start: number; end: number; bottom: number; top: number };

/**
 * 벽 하나를 조각으로 나눈다. 문이 있으면 문 너비만큼 비우고 문 위(인방)는 남긴다.
 * 길이가 0인 조각은 만들지 않는다.
 */
export function wallPieces(
  start: number,
  end: number,
  door?: { at: number; width: number },
): WallPiece[] {
  if (!door) return [{ start, end, bottom: 0, top: WALL_HEIGHT }];
  const [left, right] = [door.at - door.width / 2, door.at + door.width / 2];
  const pieces: WallPiece[] = [
    { start, end: left, bottom: 0, top: WALL_HEIGHT },
    { start: right, end, bottom: 0, top: WALL_HEIGHT },
  ].filter((piece) => piece.end - piece.start > 1e-6);
  pieces.push({ start: left, end: right, bottom: DOOR_HEIGHT, top: WALL_HEIGHT });
  return pieces;
}

/**
 * 방의 벽 조각들. 카메라 쪽(앞·오른쪽) 두 벽은 만들지 않아 방 안이 보인다.
 * 뒤쪽(N) 벽은 왼쪽 벽 두께만큼 길게 세워 모서리를 덮는다.
 */
export function shellWalls(size: RoomSize, door?: SceneDoor) {
  const doorOn = (wall: 'N' | 'W') => (door?.wall === wall ? door : undefined);
  return [
    ...wallPieces(-WALL_THICKNESS, size.width, doorOn('N')).map((p) => ({
      ...p,
      wall: 'N' as const,
    })),
    ...wallPieces(0, size.depth, doorOn('W')).map((p) => ({ ...p, wall: 'W' as const })),
  ];
}

/**
 * 바닥, 벽(뒤쪽·왼쪽), 걸레받이, 문, 벽 장식을 parent에 더한다.
 * 방 왼쪽 뒤 모서리가 (0, 0)이고 x는 오른쪽, z는 앞쪽이다 (미터).
 */
export function addRoomShell(parent: Object3D, scene: RoomScene, size: RoomSize) {
  const { width, depth } = size;
  const t = WALL_THICKNESS;
  const floor = floorMaterials(scene.floor);

  box(
    parent,
    floor.floor,
    [width, FLOOR_THICKNESS, depth],
    [width / 2, -FLOOR_THICKNESS / 2, depth / 2],
  );
  // 마루 이음매 (얇은 줄)
  for (let x = SEAM_SPACING; x < width - 1e-6; x += SEAM_SPACING) {
    box(parent, floor.seam, [0.008, 0.002, depth], [x, 0.001, depth / 2]);
  }
  box(
    parent,
    materials.plinth,
    [width + PLINTH_MARGIN * 2, 0.18, depth + PLINTH_MARGIN * 2],
    [width / 2 - t / 2, -FLOOR_THICKNESS - 0.09, depth / 2 - t / 2],
  );

  for (const piece of shellWalls(size, scene.door)) {
    const length = piece.end - piece.start;
    const height = piece.top - piece.bottom;
    const along = (piece.start + piece.end) / 2;
    const y = (piece.bottom + piece.top) / 2;
    if (piece.wall === 'N') box(parent, materials.wall, [length, height, t], [along, y, -t / 2]);
    else box(parent, materials.wall, [t, height, length], [-t / 2, y, along]);
  }
  // 벽 위 짙은 띠와 걸레받이
  box(
    parent,
    materials.wallCap,
    [width + t, 0.02, t],
    [width / 2 - t / 2, WALL_HEIGHT + 0.01, -t / 2],
  );
  box(parent, materials.wallCap, [t, 0.02, depth], [-t / 2, WALL_HEIGHT + 0.01, depth / 2]);
  box(parent, materials.plinth, [width, 0.09, 0.016], [width / 2, 0.045, 0.008]);
  box(parent, materials.plinth, [0.016, 0.09, depth], [0.008, 0.045, depth / 2]);

  // 벽 안쪽 면 기준 자리: 벽을 따라 x, 방 안쪽으로 z
  const onWall = (wall: 'N' | 'W', at: number) =>
    wall === 'N' ? group(parent, at, 0) : group(parent, 0, at, Math.PI / 2);

  if (scene.door) {
    const { width: w } = scene.door;
    const door = onWall(scene.door.wall, scene.door.at);
    // 닫힌 문짝은 벽 두께 가운데에 넣는다
    box(door, materials.oak, [w, DOOR_HEIGHT, 0.04], [0, DOOR_HEIGHT / 2, -t / 2]);
    box(door, materials.plinth, [w + 0.1, 0.05, 0.05], [0, DOOR_HEIGHT + 0.025, 0.025]);
    cylinder(
      door,
      materials.brass,
      [0.012, 0.012, 0.12, 6],
      [w / 2 - 0.1, 1.0, -t / 2 + 0.06],
    ).rotation.z = Math.PI / 2;
  }
  for (const deco of scene.walls) addWallDeco(onWall(deco.wall, deco.at), deco.kind, deco.width);
}
