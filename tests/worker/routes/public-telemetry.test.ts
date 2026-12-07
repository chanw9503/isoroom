import { app } from '@worker/app';
import { env } from 'cloudflare:workers';
import { afterEach, describe, expect, it, vi } from 'vitest';

const VALID = { tier: 'mid', outcome: '3d', p90Ms: 24, losses: 0, viewport: 'phone' };

function post(body: unknown) {
  return app.request(
    '/api/telemetry/3d',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'User-Agent': 'Mozilla/5.0 test' },
      body: typeof body === 'string' ? body : JSON.stringify(body),
    },
    env,
  );
}

afterEach(() => vi.restoreAllMocks());

describe('3D 성능 기록 API', () => {
  it('정한 칸을 받아 204로 답하고 로그 한 줄을 남긴다', async () => {
    // 준비
    const info = vi.spyOn(console, 'info').mockImplementation(() => undefined);

    // 실행
    const res = await post(VALID);

    // 확인
    expect(res.status).toBe(204);
    expect(info).toHaveBeenCalledTimes(1);
    expect(info).toHaveBeenCalledWith({ event: 'scene3d', ...VALID });
  });

  it('2D로 바뀐 이유를 함께 남긴다', async () => {
    // 준비
    const info = vi.spyOn(console, 'info').mockImplementation(() => undefined);
    const body = {
      tier: 'none',
      outcome: '2d',
      reason: 'unsupported',
      losses: 0,
      viewport: 'phone',
    };

    // 실행
    await post(body);

    // 확인
    expect(info).toHaveBeenCalledWith({ event: 'scene3d', ...body });
  });

  it('정한 칸 밖의 값은 버리고 로그에 개인정보가 없다', async () => {
    // 준비
    const info = vi.spyOn(console, 'info').mockImplementation(() => undefined);
    const extra = { ...VALID, name: '홍길동', phone: '01012345678', url: '/b/ABC#t=secret' };

    // 실행
    const res = await post(extra);

    // 확인
    expect(res.status).toBe(204);
    const logged = JSON.stringify(info.mock.calls);
    expect(logged).not.toMatch(/홍길동|0101234|secret|Mozilla|requestId/);
    expect(Object.keys(info.mock.calls[0]?.[0] as object).sort()).toEqual(
      ['event', 'losses', 'outcome', 'p90Ms', 'tier', 'viewport'].sort(),
    );
  });

  it('값이 정한 범위를 벗어나면 400 VALIDATION이고 아무것도 남기지 않는다', async () => {
    // 준비
    const info = vi.spyOn(console, 'info').mockImplementation(() => undefined);
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);

    // 실행
    const res = await post({ ...VALID, tier: 'ultra', p90Ms: 99_999 });

    // 확인
    expect(res.status).toBe(400);
    expect(await res.json()).toMatchObject({ code: 'VALIDATION' });
    expect(info).not.toHaveBeenCalled();
  });
});
