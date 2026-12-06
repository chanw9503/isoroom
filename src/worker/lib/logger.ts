import { statusOf, type ErrorCode } from '@shared/errors/error-codes';

export type FailureLogEntry = {
  requestId: string;
  code: ErrorCode;
  /** 실제 주소가 아니라 경로 틀 (예: /api/bookings/:code) */
  route: string;
};

/**
 * 실패를 로그로 남긴다. 4xx는 warn, 5xx는 error.
 * 이름·연락처·토큰·요청 본문은 받지도 않는다 (CLAUDE.md 절대 규칙 7).
 */
export function logFailure(entry: FailureLogEntry): void {
  const { requestId, code, route } = entry;
  const log = statusOf(code) >= 500 ? console.error : console.warn;
  log({ requestId, code, route });
}
