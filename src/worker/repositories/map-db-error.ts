import { AppError } from '../errors/app-error';

/** 에러가 아니라 서비스가 다르게 처리할 충돌 */
export type DbConflict =
  /** 같은 중복 방지 키: 원래 예약을 돌려준다 */
  | { kind: 'idempotency-replay' }
  /** 예약번호가 겹침: 새 번호로 다시 시도한다 */
  | { kind: 'booking-code-taken' }
  /** 같은 문의 중복 방지 키: 원래 문의를 돌려준다 */
  | { kind: 'inquiry-idempotency-replay' }
  /** 같은 사진 id (화면이 다시 시도함): 먼저 저장된 사진을 돌려준다 */
  | { kind: 'photo-id-replay' };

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
  ['UNIQUE constraint failed: inquiries.idempotency_key', { kind: 'inquiry-idempotency-replay' }],
  ['UNIQUE constraint failed: room_media.id', { kind: 'photo-id-replay' }],
  // 파일 이름에 사진 id가 들어가므로 같은 id면 이름도 겹친다 (어느 제약이 먼저 걸릴지 정해져 있지 않음)
  ['UNIQUE constraint failed: room_media.r2_key', { kind: 'photo-id-replay' }],
];

/**
 * 맨 안쪽 원인(cause)의 메시지. Drizzle은 겉 메시지에 쿼리 문장과 매개변수(손님 입력값)를 싣고,
 * D1의 실제 에러를 cause에 담는다. 입력값이 판단에 끼지 않게 원인만 본다.
 */
function rootMessageOf(error: unknown): string | null {
  let current: unknown = error;
  for (
    let depth = 0;
    current instanceof Error && current.cause instanceof Error && depth < 5;
    depth += 1
  ) {
    current = current.cause;
  }
  return current instanceof Error ? current.message : null;
}

/** DB 에러를 우리 에러 코드나 충돌 신호로 바꾼다. 모르는 에러는 원래 에러를 cause로 담은 INTERNAL. */
export function mapDbError(error: unknown): AppError | DbConflict {
  if (error instanceof AppError) return error;
  const text = rootMessageOf(error);
  if (text !== null) {
    for (const [pattern, result] of RULES) {
      if (text.includes(pattern))
        return result instanceof AppError ? new AppError(result.code) : result;
    }
  }
  return new AppError('INTERNAL', undefined, { cause: error });
}
