import { z } from 'zod';

/** 아트홀 문의 본문. 금액은 받지 않는다 (사장님이 승인 때 정함). */
export const createInquiryBodySchema = z.strictObject({
  roomId: z.string().min(1).max(100),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  hours: z.array(z.number().int()).min(1).max(12),
  purpose: z.string().trim().min(1).max(200),
  headcount: z.number().int().min(1).max(1000),
  equipmentNote: z.string().trim().max(500).nullable().optional(),
  name: z.string().trim().min(1).max(30),
  phone: z.string().min(1).max(30),
  email: z.email().max(254),
  turnstileToken: z.string().min(1).max(2048),
});

export const createdInquirySchema = z.object({ inquiryId: z.string() });
