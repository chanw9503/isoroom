import { MutationObserver } from '@tanstack/react-query';
import { toast } from 'sonner';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { ApiError, type ClientErrorCode } from './api-client';
import { createQueryClient, shouldRetryQuery } from './query-client';

function apiError(code: ClientErrorCode, status: number) {
  return new ApiError({ code, status, requestId: null });
}

/** 실패하는 저장 요청을 한 번 실행한다. */
async function runFailingMutation(error: ApiError, meta?: Record<string, unknown>) {
  const client = createQueryClient();
  const observer = new MutationObserver(client, {
    mutationFn: () => Promise.reject(error),
    meta,
  });
  await observer.mutate().catch(() => {});
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe('조회 재시도 규칙', () => {
  it('4xx는 다시 시도하지 않는다', () => {
    // 확인
    expect(shouldRetryQuery(0, apiError('NOT_FOUND', 404))).toBe(false);
  });

  it('5xx는 두 번까지 다시 시도한다', () => {
    // 준비
    const error = apiError('INTERNAL', 500);

    // 확인
    expect(shouldRetryQuery(0, error)).toBe(true);
    expect(shouldRetryQuery(1, error)).toBe(true);
    expect(shouldRetryQuery(2, error)).toBe(false);
  });

  it('네트워크 실패도 두 번까지 다시 시도한다', () => {
    // 준비
    const error = apiError('NETWORK', 0);

    // 확인
    expect(shouldRetryQuery(1, error)).toBe(true);
    expect(shouldRetryQuery(2, error)).toBe(false);
  });
});

describe('저장 요청 실패 처리', () => {
  it('저장 요청은 자동으로 다시 시도하지 않는다', () => {
    // 실행
    const retry = createQueryClient().getDefaultOptions().mutations?.retry;

    // 확인
    expect(retry).toBe(false);
  });

  it('handledCodes에 있는 코드는 중앙 토스트를 띄우지 않는다', async () => {
    // 준비
    const toastError = vi.spyOn(toast, 'error');

    // 실행
    await runFailingMutation(apiError('SLOT_TAKEN', 409), { handledCodes: ['SLOT_TAKEN'] });

    // 확인
    expect(toastError).not.toHaveBeenCalled();
  });

  it('silent이면 중앙 토스트를 띄우지 않는다', async () => {
    // 준비
    const toastError = vi.spyOn(toast, 'error');

    // 실행
    await runFailingMutation(apiError('INTERNAL', 500), { silent: true });

    // 확인
    expect(toastError).not.toHaveBeenCalled();
  });

  it('그 밖의 코드는 코드별 문구로 토스트를 띄운다', async () => {
    // 준비
    const toastError = vi.spyOn(toast, 'error');

    // 실행
    await runFailingMutation(apiError('SLOT_TAKEN', 409));

    // 확인
    expect(toastError).toHaveBeenCalledWith('방금 다른 분이 이 시간을 예약했어요.');
  });
});
