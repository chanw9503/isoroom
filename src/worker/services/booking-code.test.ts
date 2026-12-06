import { describe, expect, it } from 'vitest';

import { AppError } from '../errors/app-error';
import { newBookingCode, saveWithFreshCode } from './booking-code';

/** D1·Drizzle가 던지는 모양을 흉내 낸 제약 위반 */
function d1Error(message: string) {
  return new Error('Failed query', { cause: new Error(`D1_ERROR: ${message}: SQLITE_CONSTRAINT`) });
}

const CODE_TAKEN = 'UNIQUE constraint failed: bookings.code';

describe('예약번호', () => {
  it('숫자 8자리다', () => {
    // 실행 · 확인
    for (let i = 0; i < 20; i += 1) expect(newBookingCode()).toMatch(/^\d{8}$/);
  });

  it('번호가 겹치면 새 번호로 다시 저장하고, 결과를 돌려준다', async () => {
    // 준비
    const tried: string[] = [];
    const save = async (code: string) => {
      tried.push(code);
      if (tried.length < 3) throw d1Error(CODE_TAKEN);
      return 'saved';
    };

    // 실행
    const result = await saveWithFreshCode(save);

    // 확인
    expect(result).toBe('saved');
    expect(tried).toHaveLength(3);
  });

  it('세 번 모두 겹치면 INTERNAL이다', async () => {
    // 실행 · 확인
    await expect(
      saveWithFreshCode(async () => {
        throw d1Error(CODE_TAKEN);
      }),
    ).rejects.toMatchObject({ code: 'INTERNAL' });
  });

  it('시간칸 겹침 같은 다른 위반은 다시 시도하지 않고 그 코드로 실패한다', async () => {
    // 준비
    let calls = 0;

    // 실행
    const result = saveWithFreshCode(async () => {
      calls += 1;
      throw d1Error('UNIQUE constraint failed: slots.room_id, slots.date, slots.hour');
    });

    // 확인
    await expect(result).rejects.toMatchObject({ code: 'SLOT_TAKEN' });
    expect(calls).toBe(1);
  });

  it('중복 방지 키 충돌은 여기서 처리할 수 없어 INTERNAL이다', async () => {
    // 실행 · 확인
    await expect(
      saveWithFreshCode(async () => {
        throw d1Error('UNIQUE constraint failed: bookings.idempotency_key');
      }),
    ).rejects.toMatchObject({ code: 'INTERNAL' });
  });

  it('저장 함수가 던진 AppError는 그대로 내보낸다', async () => {
    // 실행 · 확인
    await expect(
      saveWithFreshCode(async () => {
        throw new AppError('INVALID_STATE');
      }),
    ).rejects.toMatchObject({ code: 'INVALID_STATE' });
  });
});
