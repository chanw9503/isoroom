import { hc } from 'hono/client';

import type { ErrorCode } from '@shared/errors/error-codes';
import { problemDetailsSchema } from '@shared/errors/problem-details';
import type { AppType } from '@worker/app';

/** 서버 코드 + 서버까지 가지 못한 경우(NETWORK) */
export type ClientErrorCode = ErrorCode | 'NETWORK';

type ApiErrorInit = {
  code: ClientErrorCode;
  /** 0이면 응답을 받지 못함 */
  status: number;
  /** 문의 코드. 서버가 준 응답이 아니면 null */
  requestId: string | null;
  fields?: Record<string, ErrorCode>;
};

/** 화면이 받는 유일한 실패 형태. 문구는 toMessage()로만 만든다. */
export class ApiError extends Error {
  readonly code: ClientErrorCode;
  readonly status: number;
  readonly requestId: string | null;
  readonly fields?: Record<string, ErrorCode>;

  constructor({ code, status, requestId, fields }: ApiErrorInit) {
    super(code);
    this.name = 'ApiError';
    this.code = code;
    this.status = status;
    this.requestId = requestId;
    if (fields) this.fields = fields;
  }
}

/** 잡은 에러를 ApiError로. 우리 형식이 아닌 실패(버그 등)는 INTERNAL */
export function toApiError(caught: unknown): ApiError {
  return caught instanceof ApiError
    ? caught
    : new ApiError({ code: 'INTERNAL', status: 0, requestId: null });
}

/** 타입이 붙은 서버 클라이언트. 예: `api.api.health.$get()` */
export const api = hc<AppType>('/');

/** 주소에 :id가 있는 라우트는 본문 타입이 없어(서버가 parseInput으로 직접 검사) 본문을 init으로 보낸다 */
export function jsonInit(body: unknown) {
  return {
    init: { body: JSON.stringify(body), headers: { 'Content-Type': 'application/json' } },
  };
}

/**
 * 서버 응답을 해석한다. 성공이면 JSON 본문, 실패면 항상 ApiError.
 * 502 HTML처럼 우리 형식이 아닌 응답도 INTERNAL로 바꿔 화면이 깨지지 않게 한다.
 */
export async function parseResponse<T>(request: Promise<Response>): Promise<T> {
  let response: Response;
  try {
    response = await request;
  } catch {
    throw new ApiError({ code: 'NETWORK', status: 0, requestId: null });
  }

  // 본문 없는 성공(204, 예: 사진 지우기)은 읽지 않는다
  if (response.status === 204) return undefined as T;
  if (response.ok) return (await response.json()) as T;

  const body: unknown = await response.json().catch(() => null);
  const problem = problemDetailsSchema.safeParse(body);
  if (!problem.success) {
    throw new ApiError({ code: 'INTERNAL', status: response.status, requestId: null });
  }
  throw new ApiError({
    code: problem.data.code,
    status: response.status,
    requestId: problem.data.requestId,
    ...(problem.data.fields ? { fields: problem.data.fields } : {}),
  });
}
