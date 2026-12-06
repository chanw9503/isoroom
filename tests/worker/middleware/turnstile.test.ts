import { AppError } from '@worker/errors/app-error';
import { assertHuman } from '@worker/middleware/turnstile';
import { afterEach, describe, expect, it, vi } from 'vitest';

const args = { token: 'XXXX.DUMMY.TOKEN.XXXX', ip: null };

describe('봇 검사', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('검사 서버에 닿지 못하면 통과시키지 않고 BOT_CHECK_FAILED다', async () => {
    // 준비
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(new TypeError('network'));

    // 실행
    const result = assertHuman('secret', args);

    // 확인
    await expect(result).rejects.toBeInstanceOf(AppError);
    await expect(result).rejects.toMatchObject({ code: 'BOT_CHECK_FAILED' });
  });

  it('검사 서버가 실패 상태(500)로 답하면 BOT_CHECK_FAILED다', async () => {
    // 준비
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      Response.json({ success: true }, { status: 500 }),
    );

    // 실행 · 확인
    await expect(assertHuman('secret', args)).rejects.toMatchObject({ code: 'BOT_CHECK_FAILED' });
  });

  it('검사 서버가 success: true로 답하면 통과한다', async () => {
    // 준비
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(Response.json({ success: true }));

    // 실행 · 확인
    await expect(assertHuman('secret', args)).resolves.toBeUndefined();
  });
});
