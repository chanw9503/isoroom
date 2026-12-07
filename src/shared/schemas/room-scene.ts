import { z } from 'zod';

import { expandItem, type PlacedItem } from '../room-scene-layout';

/**
 * 방 안 3D 배치 (DB `rooms.scene_3d`, 방 보기 API의 `scene3d`). ADR 29: 가구·악기는 코드가 그린다.
 * 단위는 미터, 회전(rot)은 도. 방 왼쪽 뒤 모서리(카메라에서 가장 먼 모서리)가 (0, 0),
 * x는 오른쪽, z는 앞쪽. 카메라 쪽 두 벽(앞·오른쪽)은 그리지 않으므로 문과 벽 장식은 뒤쪽(N)·왼쪽(W) 벽에만.
 */

/** 방 한 변의 최대 길이 (아트홀도 넉넉히 들어감). 잘못된 큰 값이 3D를 망치지 않게 */
const MAX_METERS = 50;
const meters = z.number().min(0).max(MAX_METERS);
const length = z.number().positive().max(MAX_METERS);
const degrees = z.number().min(-360).max(360);
const position = { x: meters, z: meters };

/** 같은 자리 물건: 보면대·의자·객석 의자·조명·스피커·첼로 */
const simpleItem = z.object({
  kind: z.enum(['stand', 'chair', 'seat', 'lamp', 'speaker', 'cello']),
  ...position,
  rot: degrees.optional(),
});

export const sceneItemSchema = z.discriminatedUnion('kind', [
  z.object({
    kind: z.literal('upright'),
    ...position,
    rot: degrees.optional(),
    bench: z.boolean().optional(),
  }),
  z.object({
    kind: z.literal('grand'),
    ...position,
    rot: degrees.optional(),
    /** 무대 위에 놓을 때 바닥에서 띄우는 높이 */
    y: z.number().min(0).max(1.5).optional(),
  }),
  simpleItem,
  z.object({
    kind: z.literal('plant'),
    ...position,
    scale: z.number().min(0.5).max(1.5).optional(),
  }),
  z.object({
    kind: z.literal('rug'),
    ...position,
    w: length,
    d: length,
    color: z.string().regex(/^#[0-9a-f]{6}$/i),
  }),
  z.object({ kind: z.literal('stage'), ...position, w: length, d: length }),
  /** 객석 줄임: 칸 × 줄 */
  z.object({
    kind: z.literal('seats'),
    ...position,
    cols: z.number().int().min(1).max(20),
    rows: z.number().int().min(1).max(12),
  }),
  /** 보면대와 의자 반원 줄임 */
  z.object({
    kind: z.literal('ring'),
    ...position,
    count: z.number().int().min(2).max(12),
    radius: z.number().min(0.6).max(5),
  }),
]);

const wallName = z.enum(['N', 'W']);

export const WALL_DECO_KINDS = ['window', 'slats', 'mirror', 'art', 'curtain', 'track'] as const;

/** 벽 장식: 벽을 따라 at(가운데)에 width만큼 */
export const wallDecoSchema = z.object({
  wall: wallName,
  kind: z.enum(WALL_DECO_KINDS),
  at: meters,
  width: length,
});

export const sceneDoorSchema = z.object({
  wall: wallName,
  at: meters,
  width: z.number().min(0.6).max(3),
});

/** 모양만 검사 (방 크기와 비교는 roomSceneSchemaFor) */
export const roomSceneSchema = z.object({
  floor: z.enum(['oak', 'walnut']),
  door: sceneDoorSchema.optional(),
  walls: z.array(wallDecoSchema).max(12),
  items: z.array(sceneItemSchema).max(60),
});

export type RoomScene = z.infer<typeof roomSceneSchema>;
export type SceneItem = z.infer<typeof sceneItemSchema>;
export type WallDeco = z.infer<typeof wallDecoSchema>;
export type SceneDoor = z.infer<typeof sceneDoorSchema>;
export type RoomSize = { width: number; depth: number };

const EPSILON = 1e-6;

/** 펼친 물건 하나가 바닥에서 차지하는 범위 */
function footprint(item: PlacedItem) {
  const [hw, hd] = [(item.w ?? 0) / 2, (item.d ?? 0) / 2];
  return { minX: item.x - hw, maxX: item.x + hw, minZ: item.z - hd, maxZ: item.z + hd };
}

function isInside(item: PlacedItem, size: RoomSize) {
  const f = footprint(item);
  return (
    f.minX >= -EPSILON &&
    f.minZ >= -EPSILON &&
    f.maxX <= size.width + EPSILON &&
    f.maxZ <= size.depth + EPSILON
  );
}

function fitsWall(span: { wall: 'N' | 'W'; at: number; width: number }, size: RoomSize) {
  const wallLength = span.wall === 'N' ? size.width : size.depth;
  return span.at - span.width / 2 >= -EPSILON && span.at + span.width / 2 <= wallLength + EPSILON;
}

/** 이 방 크기 안에 모든 물건·문·벽 장식이 들어가는지까지 검사하는 스키마 (업체 JSON 검사용) */
export function roomSceneSchemaFor(size: RoomSize) {
  return roomSceneSchema.superRefine((scene, ctx) => {
    if (scene.door && !fitsWall(scene.door, size)) {
      ctx.addIssue({ code: 'custom', path: ['door'], message: '문이 벽 길이를 넘는다' });
    }
    scene.walls.forEach((deco, i) => {
      if (!fitsWall(deco, size)) {
        ctx.addIssue({ code: 'custom', path: ['walls', i], message: '벽 장식이 벽 길이를 넘는다' });
      }
    });
    scene.items.forEach((item, i) => {
      if (!expandItem(item).every((placed) => isInside(placed, size))) {
        ctx.addIssue({ code: 'custom', path: ['items', i], message: '물건이 방 밖에 있다' });
      }
    });
  });
}
