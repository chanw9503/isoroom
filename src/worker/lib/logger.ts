import { statusOf, type ErrorCode } from '@shared/errors/error-codes';
import type { SceneTelemetry } from '@shared/schemas/telemetry';

export type FailureLogEntry = {
  requestId: string;
  code: ErrorCode;
  /** 실제 주소가 아니라 경로 틀 (예: /api/bookings/:code) */
  route: string;
  /** INTERNAL일 때만: 에러 종류 이름 (ADR 0021). errorNameOf()로 만든다 */
  errorName?: string;
  /** 정기 작업처럼 예약 한 건을 다루다 실패했을 때 그 예약 id */
  bookingId?: string;
};

const SAFE_ERROR_NAME = /^[A-Za-z][\w.]{0,63}$/;

/** 던져진 값의 종류 이름. 메시지는 보지 않고, 짧은 식별자가 아니면 UnknownError. */
export function errorNameOf(thrown: unknown): string {
  if (!(thrown instanceof Error)) return 'NonError';
  return SAFE_ERROR_NAME.test(thrown.name) ? thrown.name : 'UnknownError';
}

/**
 * 실패를 로그로 남긴다. 4xx는 warn, 5xx는 error.
 * 이름·연락처·토큰·요청 본문·에러 메시지는 받지도 않는다 (CLAUDE.md 절대 규칙 7, ADR 0021).
 */
export function logFailure(entry: FailureLogEntry): void {
  const { requestId, code, route, errorName, bookingId } = entry;
  const log = statusOf(code) >= 500 ? console.error : console.warn;
  log({
    requestId,
    code,
    route,
    ...(errorName === undefined ? {} : { errorName }),
    ...(bookingId === undefined ? {} : { bookingId }),
  });
}

/**
 * 3D 성능 기록 한 줄 (ADR 30: 절대 규칙 7의 하나뿐인 예외).
 * 검사를 통과한 정해진 칸만 받는다. 문의 코드·주소·헤더는 넣지 않는다.
 */
export function logSceneTelemetry(entry: SceneTelemetry): void {
  const { tier, outcome, reason, p90Ms, losses, viewport } = entry;
  console.info({
    event: 'scene3d',
    tier,
    outcome,
    ...(reason === undefined ? {} : { reason }),
    ...(p90Ms === undefined ? {} : { p90Ms }),
    losses,
    viewport,
  });
}
