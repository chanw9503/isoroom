import { AppError } from '@worker/errors/app-error';
import { assertHuman } from '@worker/middleware/turnstile';
import { afterEach, describe, expect, it, vi } from 'vitest';

const args = { token: 'XXXX.DUMMY.TOKEN.XXXX', ip: null, hostname: 'isoroom.example' };
/** 실제 운영 키처럼 생긴 값 (Cloudflare 공개 테스트 키가 아님) */
const REAL_SECRET = '0x4AAAAAAA-real-looking-secret';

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
    await expect(assertHuman('1x0000000000000000000000000000000AA', args)).resolves.toBeUndefined();
  });

  it('실제 키에서 검사 결과의 사이트 주소가 우리 주소와 다르면 BOT_CHECK_FAILED다 (다른 사이트에서 받은 토큰)', async () => {
    // 준비
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      Response.json({ success: true, hostname: 'evil.example' }),
    );

    // 실행 · 확인
    await expect(assertHuman(REAL_SECRET, args)).rejects.toMatchObject({
      code: 'BOT_CHECK_FAILED',
    });
  });

  it('실제 키에서 사이트 주소가 없으면 BOT_CHECK_FAILED다', async () => {
    // 준비
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(Response.json({ success: true }));

    // 실행 · 확인
    await expect(assertHuman(REAL_SECRET, args)).rejects.toMatchObject({
      code: 'BOT_CHECK_FAILED',
    });
  });

  it('실제 키에서 사이트 주소가 우리 주소와 같으면 통과한다', async () => {
    // 준비
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      Response.json({ success: true, hostname: 'isoroom.example' }),
    );

    // 실행 · 확인
    await expect(assertHuman(REAL_SECRET, args)).resolves.toBeUndefined();
  });

  it('Cloudflare 공개 테스트 키는 사이트 주소를 example.com으로 주므로 주소 확인을 건너뛴다', async () => {
    // 준비
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      Response.json({ success: true, hostname: 'example.com' }),
    );

    // 실행 · 확인
    await expect(assertHuman('1x0000000000000000000000000000000AA', args)).resolves.toBeUndefined();
  });
});
