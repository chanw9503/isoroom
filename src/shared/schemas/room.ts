import { z } from 'zod';

import { roomPhotoSchema } from './room-photo';
import { roomSceneSchema } from './room-scene';

/** 층 평면에서 방의 자리 (x·z는 위치, width·depth는 크기. 단위는 미터로 본다). 홈 지도와 3D가 같이 쓴다. */
export const layout3dSchema = z.object({
  x: z.number(),
  z: z.number(),
  width: z.number().positive(),
  depth: z.number().positive(),
});

/**
 * 층 평면의 문 하나 (미터, 위에서 본 배치).
 * axis 'x'는 z 위치의 가로 벽에서 x부터 length만큼, 'z'는 x 위치의 세로 벽에서 z부터 length만큼이다.
 */
export const floorDoorSchema = z.object({
  x: z.number(),
  z: z.number(),
  length: z.number().positive(),
  axis: z.enum(['x', 'z']),
  kind: z.enum(['room', 'entrance']),
});

/** 손님 화면에 그리는 층 배치: 층 크기와 문. 장부의 벽·창문 같은 나머지는 내보내지 않는다. */
export const floorLayoutSchema = z.object({
  width: z.number().positive(),
  depth: z.number().positive(),
  doors: z.array(floorDoorSchema),
});

/** 방 목록 한 줄 (손님 화면). 업체의 계좌·출입 정보는 넣지 않는다. */
export const roomSummarySchema = z.object({
  id: z.string(),
  name: z.string(),
  kind: z.enum(['practice', 'hall']),
  bookingMode: z.enum(['instant', 'inquiry']),
  capacity: z.number().int(),
  /** 시간당 요금(원). 화면 표시용이고, 최종 금액은 서버가 계산한다. */
  hourlyRate: z.number().int(),
  equipment: z.array(z.string()),
  layout3d: layout3dSchema,
  /** 대표 사진 (사장님이 올린 첫 장). 없으면 null이고 화면은 예시 그림을 쓴다 (ADR 39) */
  coverPhoto: roomPhotoSchema.nullable(),
});

export const roomListSchema = z.object({
  rooms: z.array(roomSummarySchema),
  floorLayout: floorLayoutSchema,
});

/**
 * 방 보기 화면. scene3d는 3D로 그릴 방 안 배치 (없으면 null, 화면은 사진 자리).
 * photos는 사장님이 올린 사진 (앞이 대표). 없으면 빈 목록이고 화면은 예시 그림을 쓴다.
 */
export const roomDetailSchema = roomSummarySchema.extend({
  gltfUrl: z.string().nullable(),
  scene3d: roomSceneSchema.nullable(),
  photos: z.array(roomPhotoSchema),
});

export type FloorDoor = z.infer<typeof floorDoorSchema>;
export type FloorLayout = z.infer<typeof floorLayoutSchema>;
export type Layout3d = z.infer<typeof layout3dSchema>;
export type RoomSummary = z.infer<typeof roomSummarySchema>;
export type RoomDetail = z.infer<typeof roomDetailSchema>;
