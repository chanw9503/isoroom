import { z } from 'zod';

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
});

export const roomListSchema = z.object({ rooms: z.array(roomSummarySchema) });

/** 방 보기 화면 */
export const roomDetailSchema = roomSummarySchema.extend({
  layout3d: z.unknown(),
  gltfUrl: z.string().nullable(),
});

export type RoomSummary = z.infer<typeof roomSummarySchema>;
export type RoomDetail = z.infer<typeof roomDetailSchema>;
