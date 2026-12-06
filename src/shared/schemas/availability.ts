import { z } from 'zod';

/** 칸 하나의 상태. free: 비어 있음, pending: 입금 대기 중, booked: 확정·정리 시간 */
export const slotStateSchema = z.enum(['free', 'pending', 'booked']);

export const availabilityQuerySchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
});

export const availabilitySchema = z.object({
  date: z.string(),
  rooms: z.array(
    z.object({
      roomId: z.string(),
      hours: z.array(z.object({ hour: z.number().int(), state: slotStateSchema })),
    }),
  ),
});

export type SlotState = z.infer<typeof slotStateSchema>;
export type Availability = z.infer<typeof availabilitySchema>;
