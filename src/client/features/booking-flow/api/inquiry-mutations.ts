import type { z } from 'zod';

import type { createInquiryBodySchema, createdInquirySchema } from '@shared/schemas/inquiry';

import { api, parseResponse } from '@client/api/api-client';

export type CreateInquiryBody = z.infer<typeof createInquiryBodySchema>;

/** 아트홀 문의. 중복 방지 키는 부르는 쪽이 만든다 (재시도에 같은 키를 쓰려고) */
export function createInquiry(body: CreateInquiryBody, idempotencyKey: string) {
  return parseResponse<z.infer<typeof createdInquirySchema>>(
    api.api.inquiries.$post({ json: body }, { headers: { 'Idempotency-Key': idempotencyKey } }),
  );
}
