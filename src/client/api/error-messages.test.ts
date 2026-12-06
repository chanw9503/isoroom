import { describe, expect, it } from 'vitest';

import { ApiError } from './api-client';
import { ERROR_MESSAGES, toMessage, type ClientErrorCode } from './error-messages';

describe('에러 문구', () => {
  it.each(Object.entries(ERROR_MESSAGES) as [ClientErrorCode, string][])(
    '%s 코드는 정해진 한국어 문구를 보여준다',
    (code, message) => {
      // 준비
      const error = new ApiError({ code, status: 400, requestId: 'req-1' });

      // 실행
      const shown = toMessage(error);

      // 확인
      expect(shown).toBe(message);
    },
  );

  it('SLOT_TAKEN 문구는 "방금 다른 분이 이 시간을 예약했어요."다', () => {
    // 확인
    expect(ERROR_MESSAGES.SLOT_TAKEN).toBe('방금 다른 분이 이 시간을 예약했어요.');
  });

  it('ApiError가 아닌 에러는 "잠시 후 다시 시도해 주세요."를 보여준다', () => {
    // 실행
    const shown = toMessage(new Error('Cannot read properties of undefined'));

    // 확인
    expect(shown).toBe('잠시 후 다시 시도해 주세요.');
  });
});
