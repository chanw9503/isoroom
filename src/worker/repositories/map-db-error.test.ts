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

  it('쿼리 문장(겉 메시지)에 제약 문구가 있어도 원인 메시지만 보고 판단한다', () => {
    // 준비 (손님이 입력한 값이 쿼리 매개변수로 겉 메시지에 실릴 수 있다)
    const error = new Error(
      'Failed query: insert into bookings ... params: UNIQUE constraint failed: slots.room_id, slots.date, slots.hour',
      { cause: new Error('D1_ERROR: CHECK constraint failed: bookings_hours: SQLITE_CONSTRAINT') },
    );

    // 실행 · 확인
    expect(mapDbError(error)).toEqual(new AppError('INTERNAL'));
  });

  it('모르는 DB 에러는 INTERNAL이고, 로그의 에러 종류 이름을 위해 원래 에러를 cause로 남긴다', () => {
    // 준비
    const error = d1Error('CHECK constraint failed: slots_date_format');

    // 실행
    const mapped = mapDbError(error);

    // 확인
    expect(mapped).toBeInstanceOf(AppError);
    expect((mapped as AppError).cause).toBe(error);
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
