import { z } from 'zod';

import { ERROR_CODES } from './error-codes';

const errorCodeSchema = z.enum(ERROR_CODES);

/** 서버 실패 응답 본문 (RFC 9457 Problem Details + 우리 필드). `title`은 화면에 쓰지 않는다. */
export const problemDetailsSchema = z.object({
  type: z.literal('about:blank'),
  title: z.string(),
  status: z.number().int(),
  code: errorCodeSchema,
  /** 문의 코드. 손님이 문의할 때 알려주면 로그를 찾을 수 있다. */
  requestId: z.string(),
  /** 입력 오류일 때 칸 이름 → 에러 코드 */
  fields: z.record(z.string(), errorCodeSchema).optional(),
});

export type ProblemDetails = z.infer<typeof problemDetailsSchema>;
