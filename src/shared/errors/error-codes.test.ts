import { describe, expect, it } from 'vitest';

import { ERROR_DEFINITIONS, statusOf, type ErrorCode } from './error-codes';

const codes = Object.keys(ERROR_DEFINITIONS) as ErrorCode[];

describe('에러 코드 표', () => {
  it('모든 코드의 상태가 400~599 사이다', () => {
    // 실행
    const statuses = codes.map(statusOf);

    // 확인
    for (const status of statuses) {
      expect(status).toBeGreaterThanOrEqual(400);
      expect(status).toBeLessThan(600);
    }
  });

  it('409 코드는 충돌 네 가지다', () => {
    // 실행
    const conflicts = codes.filter((code) => statusOf(code) === 409);

    // 확인
    expect(conflicts.sort()).toEqual(
      ['IDEMPOTENCY_MISMATCH', 'INVALID_STATE', 'PENDING_LIMIT', 'SLOT_TAKEN'].sort(),
    );
  });
});
