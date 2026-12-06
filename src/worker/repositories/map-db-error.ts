import { AppError } from '../errors/app-error';

/** 에러가 아니라 서비스가 다르게 처리할 충돌 */
export type DbConflict =
  /** 같은 중복 방지 키: 원래 예약을 돌려준다 */
  | { kind: 'idempotency-replay' }
  /** 예약번호가 겹침: 새 번호로 다시 시도한다 */
  | { kind: 'booking-code-taken' };

/** 제약 위반 메시지 → 결과. 순서대로 찾는다 (database.md 표). */
const RULES: [pattern: string, result: AppError | DbConflict][] = [
  ['UNIQUE constraint failed: slots.room_id, slots.date, slots.hour', new AppError('SLOT_TAKEN')],
  [
    'UNIQUE constraint failed: bookings.studio_id, bookings.phone_normalized',
    new AppError('PENDING_LIMIT'),
  ],
  ['UNIQUE constraint failed: bookings.inquiry_id', new AppError('INVALID_STATE')],
  ['UNIQUE constraint failed: bookings.idempotency_key', { kind: 'idempotency-replay' }],
  ['UNIQUE constraint failed: bookings.code', { kind: 'booking-code-taken' }],
];

/** 에러와 그 원인(cause)들의 메시지를 모두 모은다. Drizzle은 D1 에러를 cause에 담는다. */
function messagesOf(error: unknown): string {
  const parts: string[] = [];
  let current: unknown = error;
  for (let depth = 0; current instanceof Error && depth < 5; depth += 1) {
    parts.push(current.message);
    current = current.cause;
  }
  return parts.join('\n');
}

/** DB 에러를 우리 에러 코드나 충돌 신호로 바꾼다. 모르는 에러는 INTERNAL. */
export function mapDbError(error: unknown): AppError | DbConflict {
  if (error instanceof AppError) return error;
  const text = messagesOf(error);
  for (const [pattern, result] of RULES) {
    if (text.includes(pattern))
      return result instanceof AppError ? new AppError(result.code) : result;
  }
  return new AppError('INTERNAL');
}
