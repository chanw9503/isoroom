/**
 * 에러 코드와 HTTP 상태의 유일한 원본. 서버는 이 코드로만 실패를 알리고,
 * 화면은 코드마다 정해진 한국어 문구를 보여준다. 규칙: .claude/rules/error-handling.md
 */
export const ERROR_DEFINITIONS = {
  /** 입력 형식 오류 */
  VALIDATION: { status: 400 },
  /** 로그인 없음·만료 (손님: 이메일 코드 로그인, 사장님: Access) */
  UNAUTHENTICATED: { status: 401 },
  /** 봇 검사 실패 */
  BOT_CHECK_FAILED: { status: 403 },
  /** 대상 없음 (토큰 불일치 포함) */
  NOT_FOUND: { status: 404 },
  /** 같은 시간을 다른 사람이 먼저 잡음 */
  SLOT_TAKEN: { status: 409 },
  /** 같은 번호로 입금 대기 중인 예약이 이미 있음 */
  PENDING_LIMIT: { status: 409 },
  /** 예약 상태가 이미 바뀜 */
  INVALID_STATE: { status: 409 },
  /** 같은 신청 키로 다른 내용을 보냄 */
  IDEMPOTENCY_MISMATCH: { status: 409 },
  /** 형식은 맞지만 정책 위반 (마감 지남 등) */
  BOOKING_CLOSED: { status: 422 },
  /** 방 사진이 이미 최대 장수 (MAX_PHOTOS_PER_ROOM) */
  PHOTO_LIMIT: { status: 422 },
  /** 로그인 코드가 틀림 (같은 코드로 다시 적을 수 있음, ADR 38) */
  LOGIN_CODE_INVALID: { status: 400 },
  /** 로그인 코드가 만료됐거나 틀린 횟수를 다 씀. 새 코드를 받아야 한다 */
  LOGIN_CODE_EXPIRED: { status: 400 },
  /** 요청 과다 */
  RATE_LIMITED: { status: 429 },
  /** 메일 보내기 실패. 지금은 로그에만 쓰고 응답으로 내보내지 않는다 (화면 문구는 코드 목록을 다 채우기 위함) */
  MAIL_FAILED: { status: 502 },
  /** 예상 못 한 에러 전부 */
  INTERNAL: { status: 500 },
} as const satisfies Record<string, { status: number }>;

export type ErrorCode = keyof typeof ERROR_DEFINITIONS;

export const ERROR_CODES = Object.keys(ERROR_DEFINITIONS) as [ErrorCode, ...ErrorCode[]];

export function statusOf(code: ErrorCode): number {
  return ERROR_DEFINITIONS[code].status;
}
