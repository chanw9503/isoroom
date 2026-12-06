import { createBaseApp } from '@worker/app';
import { adminAuth, ownerEmailOf } from '@worker/middleware/admin-auth';
import { env } from 'cloudflare:workers';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { accessKeys, TEST_ACCESS } from '../../support/access-jwt';

/** 인증만 붙인 작은 앱: 통과하면 검증된 사장님 이메일을 돌려준다 */
const app = createBaseApp()
  .use('/admin/*', adminAuth)
  .get('/admin/me', (c) => c.json({ email: ownerEmailOf(c) }));

const accessEnv = {
  ...env,
  ACCESS_TEAM_DOMAIN: TEST_ACCESS.teamDomain,
  ACCESS_AUD: TEST_ACCESS.aud,
};

function call(
  token: string | null,
  {
    url = 'https://isoroom.example/admin/me',
    bindings = accessEnv,
  }: { url?: string; bindings?: object } = {},
) {
  const headers: Record<string, string> =
    token === null ? {} : { 'Cf-Access-Jwt-Assertion': token };
  return app.request(url, { headers }, bindings);
}

/** 응답의 상태와 에러 코드 */
async function outcome(res: Response) {
  const body = (await res.json()) as { code?: string };
  return { status: res.status, code: body.code };
}

const DENIED = { status: 401, code: 'UNAUTHENTICATED' };

describe('관리자 인증', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  async function withKeys() {
    const keys = await accessKeys();
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockImplementation(async () => Response.json(keys.jwks));
    return { ...keys, fetchSpy };
  }

  it('올바른 Access 토큰이면 통과하고, 검증된 사장님 이메일을 넘긴다', async () => {
    // 준비
    const { token, fetchSpy } = await withKeys();

    // 실행
    const res = await call(await token());

    // 확인
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ email: 'owner@example.com' });
    expect(String(fetchSpy.mock.calls[0]?.[0])).toBe(
      `https://${TEST_ACCESS.teamDomain}/cdn-cgi/access/certs`,
    );
  });

  it('인증 헤더가 없으면 401 UNAUTHENTICATED다', async () => {
    // 준비
    await withKeys();

    // 실행 · 확인
    expect(await outcome(await call(null))).toEqual(DENIED);
  });

  it('다른 키로 서명한 (위조) 토큰은 401이다', async () => {
    // 준비
    await withKeys();
    const forger = await accessKeys('test-key');

    // 실행 · 확인
    expect(await outcome(await call(await forger.token()))).toEqual(DENIED);
  });

  it('만료된 토큰은 401이다', async () => {
    // 준비
    const { token, nowSec } = await withKeys();

    // 실행 · 확인
    expect(await outcome(await call(await token({ exp: nowSec - 1 })))).toEqual(DENIED);
  });

  it('만료 시각이 없는 토큰은 401이다', async () => {
    // 준비
    const { token } = await withKeys();

    // 실행 · 확인
    expect(await outcome(await call(await token({ exp: undefined })))).toEqual(DENIED);
  });

  it('다른 앱(aud)에 발급된 토큰은 401이다', async () => {
    // 준비
    const { token } = await withKeys();

    // 실행 · 확인
    expect(await outcome(await call(await token({ aud: 'other-app' })))).toEqual(DENIED);
  });

  it('다른 팀(iss)이 발급한 토큰은 401이다', async () => {
    // 준비
    const { token } = await withKeys();

    // 실행 · 확인
    expect(
      await outcome(await call(await token({ iss: 'https://evil.cloudflareaccess.com' }))),
    ).toEqual(DENIED);
  });

  it('이메일이 없는 토큰은 401이다', async () => {
    // 준비
    const { token } = await withKeys();

    // 실행 · 확인
    expect(await outcome(await call(await token({ email: undefined })))).toEqual(DENIED);
  });

  it('공개 키 목록을 받지 못하면 401이다', async () => {
    // 준비
    const keys = await accessKeys();
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(new TypeError('network'));

    // 실행 · 확인
    expect(await outcome(await call(await keys.token()))).toEqual(DENIED);
  });

  it('Access 설정이 없으면 토큰이 있어도 401이다 (기본은 거부)', async () => {
    // 준비
    const { token } = await withKeys();

    // 실행 · 확인
    expect(await outcome(await call(await token(), { bindings: env }))).toEqual(DENIED);
  });

  it('건너뛰기 설정(local)이 있어도 내 컴퓨터 주소가 아니면 401이다', async () => {
    // 준비
    await withKeys();

    // 실행 · 확인
    expect(
      await outcome(await call(null, { bindings: { ...accessEnv, ADMIN_AUTH_BYPASS: 'local' } })),
    ).toEqual(DENIED);
  });

  it('건너뛰기 설정(local)이고 내 컴퓨터 주소(localhost)면 토큰 없이 통과한다', async () => {
    // 실행
    const res = await call(null, {
      url: 'http://localhost:5173/admin/me',
      bindings: { ...env, ADMIN_AUTH_BYPASS: 'local' },
    });

    // 확인
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ email: 'local-owner@localhost' });
  });
});
