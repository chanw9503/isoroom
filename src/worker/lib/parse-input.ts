import type { ErrorCode } from '@shared/errors/error-codes';
import type { z } from 'zod';

import { AppError } from '../errors/app-error';

/**
 * 요청 입력을 Zod로 검사한다. 실패하면 VALIDATION과, 틀린 칸 이름(첫 경로) → 'VALIDATION'을 담은 fields.
 * 입력값과 Zod 문구는 응답·로그에 넣지 않는다 (error-handling.md).
 */
export function parseInput<T extends z.ZodType>(schema: T, input: unknown): z.infer<T> {
  const result = schema.safeParse(input);
  if (result.success) return result.data;
  const fields: Record<string, ErrorCode> = {};
  for (const issue of result.error.issues) {
    // strict 객체의 모르는 필드는 경로 대신 keys에 이름이 온다
    if (issue.code === 'unrecognized_keys') {
      for (const key of issue.keys) fields[key] = 'VALIDATION';
      continue;
    }
    const [first] = issue.path;
    fields[first === undefined ? '_' : String(first)] = 'VALIDATION';
  }
  throw new AppError('VALIDATION', fields);
}

/** 요청 본문 JSON. 읽을 수 없으면 VALIDATION */
export async function readJson(c: { req: { json(): Promise<unknown> } }): Promise<unknown> {
  return c.req.json().catch(() => {
    throw new AppError('VALIDATION');
  });
}
