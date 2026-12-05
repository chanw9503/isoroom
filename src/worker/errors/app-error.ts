import type { ErrorCode } from '@shared/errors/error-codes';

/** 예상한 실패. services는 이것만 던지고, HTTP 응답으로 바꾸는 일은 onError가 한다. */
export class AppError extends Error {
  constructor(
    readonly code: ErrorCode,
    readonly fields?: Record<string, ErrorCode>,
  ) {
    super(code);
    this.name = 'AppError';
  }
}
