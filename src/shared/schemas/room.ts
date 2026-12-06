import { z } from 'zod';

/** 층 평면에서 방의 자리 (x·z는 위치, width·depth는 크기. 단위는 미터로 본다). 홈 지도와 3D가 같이 쓴다. */
export const layout3dSchema = z.object({
  x: z.number(),
  z: z.number(),
  width: z.number().positive(),
  depth: z.number().positive(),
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
});

export const roomListSchema = z.object({ rooms: z.array(roomSummarySchema) });

/** 방 보기 화면 */
export const roomDetailSchema = roomSummarySchema.extend({
  gltfUrl: z.string().nullable(),
});

export type Layout3d = z.infer<typeof layout3dSchema>;
export type RoomSummary = z.infer<typeof roomSummarySchema>;
export type RoomDetail = z.infer<typeof roomDetailSchema>;
