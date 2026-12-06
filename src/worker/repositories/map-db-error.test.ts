import { describe, expect, it } from 'vitest';

import { AppError } from '../errors/app-error';
import { mapDbError } from './map-db-error';

/** D1·Drizzle가 던지는 모양을 흉내 낸 에러 */
function d1Error(message: string) {
  return new Error('Failed query: insert into ...', {
    cause: new Error(`D1_ERROR: ${message}: SQLITE_CONSTRAINT`),
  });
}

describe('DB 에러 변환', () => {
  it.each([
    ['UNIQUE constraint failed: slots.room_id, slots.date, slots.hour', new AppError('SLOT_TAKEN')],
    [
      'UNIQUE constraint failed: bookings.studio_id, bookings.phone_normalized',
      new AppError('PENDING_LIMIT'),
    ],
    ['UNIQUE constraint failed: bookings.inquiry_id', new AppError('INVALID_STATE')],
    ['UNIQUE constraint failed: bookings.idempotency_key', { kind: 'idempotency-replay' }],
    ['UNIQUE constraint failed: bookings.code', { kind: 'booking-code-taken' }],
  ])('%s → 정해진 결과', (message, expected) => {
    // 실행 · 확인
    expect(mapDbError(d1Error(message))).toEqual(expected);
  });

  it('모르는 제약 위반은 INTERNAL이다', () => {
    // 실행 · 확인
    expect(mapDbError(d1Error('CHECK constraint failed: slots_date_format'))).toEqual(
      new AppError('INTERNAL'),
    );
  });

  it('에러가 아닌 값도 INTERNAL이다', () => {
    // 실행 · 확인
    expect(mapDbError('문자열')).toEqual(new AppError('INTERNAL'));
  });

  it('이미 AppError면 그대로 돌려준다', () => {
    // 준비
    const error = new AppError('NOT_FOUND');

    // 실행 · 확인
    expect(mapDbError(error)).toBe(error);
  });
});
