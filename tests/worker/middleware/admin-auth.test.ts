import { createBaseApp } from '@worker/app';
import { adminAuth, ownerEmailOf } from '@worker/middleware/admin-auth';
import { env } from 'cloudflare:workers';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { accessKeys, TEST_ACCESS } from '../../support/access-jwt';
import { signIn } from '../../support/auth';

/** 인증만 붙인 작은 앱: 통과하면 검증된 사장님 이메일을 돌려준다 */
const app = createBaseApp()
  .use('/admin/*', adminAuth)
  .get('/admin/me', (c) => c.json({ email: ownerEmailOf(c) }));

/** 사장님 Worker(env.admin)의 설정: 관리자 API를 열고 Access 값을 넣은 상태 (ADR 31) */
const accessEnv = {
  ...env,
  ADMIN_ENABLED: '1',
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
      bindings: { ...env, ADMIN_ENABLED: '1', ADMIN_AUTH_BYPASS: 'local' },
    });

    // 확인
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ email: 'local-owner@localhost' });
  });

  it('손님 Worker(ADMIN_ENABLED 없음)에서는 건너뛰기 설정과 localhost여도 401이다', async () => {
    // 실행
    const res = await call(null, {
      url: 'http://localhost:5173/admin/me',
      bindings: { ...env, ADMIN_AUTH_BYPASS: 'local' },
    });

    // 확인
    expect(await outcome(res)).toEqual(DENIED);
  });

  it('손님 Worker(ADMIN_ENABLED 없음)에서는 올바른 토큰이어도 401이다', async () => {
    // 준비
    const { token } = await withKeys();
    const guestWorker = { ...accessEnv, ADMIN_ENABLED: undefined };

    // 실행 · 확인
    expect(await outcome(await call(await token(), { bindings: guestWorker }))).toEqual(DENIED);
  });

  describe('Worker 단위 Access가 신원을 넘겨 줄 때 (ctx.access)', () => {
    function withAccess(identity: { email?: string } | undefined) {
      return {
        waitUntil() {},
        passThroughOnException() {},
        props: {},
        access: { aud: TEST_ACCESS.aud, getIdentity: async () => identity },
      } as unknown as ExecutionContext;
    }

    it('신원에 이메일이 있으면 토큰 없이 통과하고 그 이메일을 넘긴다', async () => {
      // 실행
      const res = await app.request(
        'https://isoroom-admin.example/admin/me',
        {},
        { ...env, ADMIN_ENABLED: '1' },
        withAccess({ email: 'owner@example.com' }),
      );

      // 확인
      expect(res.status).toBe(200);
      expect(await res.json()).toEqual({ email: 'owner@example.com' });
    });

    it('신원이 없으면 401이다', async () => {
      // 실행
      const res = await app.request(
        'https://isoroom-admin.example/admin/me',
        {},
        { ...env, ADMIN_ENABLED: '1' },
        withAccess(undefined),
      );

      // 확인
      expect(await outcome(res)).toEqual(DENIED);
    });

    it('손님 Worker(ADMIN_ENABLED 없음)에서는 신원이 있어도 401이다', async () => {
      // 실행
      const res = await app.request(
        'https://isoroom.example/admin/me',
        {},
        env,
        withAccess({ email: 'owner@example.com' }),
      );

      // 확인
      expect(await outcome(res)).toEqual(DENIED);
    });
  });

  it('손님 로그인 쿠키만으로는 사장님 API에 들어갈 수 없다 (401)', async () => {
    // 준비
    const cookie = await signIn();

    // 실행
    const res = await app.request(
      'https://isoroom.example/admin/me',
      { headers: { Cookie: cookie } },
      accessEnv,
    );

    // 확인
    expect(await outcome(res)).toEqual(DENIED);
  });
});
