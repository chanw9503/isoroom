import { AppError } from '../errors/app-error';
import { mapDbError } from '../repositories/map-db-error';

/** 예약번호가 겹치면 새 번호로 다시 시도하는 횟수 (계획: 최대 3번) */
export const CODE_ATTEMPTS = 3;

/** 예약번호: 무작위 숫자 8자리. 겹침은 장부의 UNIQUE가 막는다 */
export function newBookingCode(): string {
  const n = new DataView(crypto.getRandomValues(new Uint8Array(4)).buffer).getUint32(0);
  return String(n % 100_000_000).padStart(8, '0');
}

/**
 * 새 예약번호로 저장하고, 번호가 겹치면 새 번호로 다시 (최대 3번).
 * 다른 제약 위반은 그 에러 코드로, 처리할 수 없는 충돌은 INTERNAL로 바로 실패한다.
 * (웹 신청은 중복 방지 키 재요청 처리가 있어 자기 반복문을 쓴다)
 */
export async function saveWithFreshCode<T>(save: (code: string) => Promise<T>): Promise<T> {
  for (let attempt = 1; attempt <= CODE_ATTEMPTS; attempt += 1) {
    try {
      return await save(newBookingCode());
    } catch (error) {
      const mapped = mapDbError(error);
      if (mapped instanceof AppError) throw mapped;
      if (mapped.kind !== 'booking-code-taken') throw new AppError('INTERNAL');
    }
  }
  throw new AppError('INTERNAL');
}
