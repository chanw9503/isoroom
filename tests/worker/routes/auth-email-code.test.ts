import { getDb } from '@worker/db/client';
import { sessions, users, verifications } from '@worker/db/schema';
import { localMailbox } from '@worker/notify/local-mailbox';
import { app } from '@worker/app';
import { env } from 'cloudflare:workers';
import { eq } from 'drizzle-orm';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  authPost,
  cookieOf,
  lastCodeFor,
  newEmail,
  ORIGIN,
  passTurnstileOnce,
  requestCode,
  SITEVERIFY,
  verifyCode,
} from '../../support/auth';

async function codeOf(res: Response) {
  return ((await res.json()) as { code?: string }).code;
}

/** 맞는 코드와 다른 6자리 */
function wrongCode(code: string) {
  return code === '000000' ? '111111' : '000000';
}

describe('이메일 코드 로그인', () => {
  beforeEach(() => {
    localMailbox.clear();
  });
  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('코드 받기', () => {
    it('코드를 받으면 그 이메일로 6자리 코드 메일이 한 통 간다', async () => {
      // 준비
      const email = newEmail();

      // 실행
      const res = await requestCode(email);

      // 확인
      expect(res.status).toBe(200);
      const mails = localMailbox.list().filter((m) => m.to === email);
      expect(mails).toHaveLength(1);
      expect(mails[0]!.template).toBe('login-code');
      expect(lastCodeFor(email)).toMatch(/^\d{6}$/);
    });

    it('봇 검사에 실패하면 BOT_CHECK_FAILED이고 코드를 보내지 않는다', async () => {
      // 준비
      const email = newEmail();
      vi.spyOn(globalThis, 'fetch').mockImplementation(async (request) => {
        const url = request instanceof Request ? request.url : String(request);
        if (url !== SITEVERIFY) throw new Error(`예상 못 한 외부 호출: ${url}`);
        return Response.json({ success: false });
      });

      // 실행
      const res = await authPost(
        '/email-otp/send-verification-otp',
        { email, type: 'sign-in' },
        { 'X-Turnstile-Token': 'XXXX.DUMMY.TOKEN.XXXX' },
      );

      // 확인
      expect(res.status).toBe(403);
      expect(await codeOf(res)).toBe('BOT_CHECK_FAILED');
      expect(localMailbox.list()).toHaveLength(0);
    });

    it('봇 검사 토큰이 없으면 VALIDATION이고 코드를 보내지 않는다', async () => {
      // 실행
      const res = await authPost('/email-otp/send-verification-otp', {
        email: newEmail(),
        type: 'sign-in',
      });

      // 확인
      expect(res.status).toBe(400);
      expect(await codeOf(res)).toBe('VALIDATION');
      expect(localMailbox.list()).toHaveLength(0);
    });

    it('같은 곳(IP)에서 1분에 열한 번째 코드 받기는 RATE_LIMITED', async () => {
      // 준비
      const ip = '203.0.113.7';
      const send = () => {
        passTurnstileOnce();
        return authPost(
          '/email-otp/send-verification-otp',
          { email: newEmail('burst'), type: 'sign-in' },
          { 'X-Turnstile-Token': 'XXXX.DUMMY.TOKEN.XXXX', 'CF-Connecting-IP': ip },
        );
      };

      // 실행
      const statuses = [];
      for (let i = 0; i < 10; i += 1) statuses.push((await send()).status);
      const eleventh = await send();

      // 확인
      expect(statuses).toEqual(Array(10).fill(200));
      expect(eleventh.status).toBe(429);
      expect(await codeOf(eleventh)).toBe('RATE_LIMITED');
    });

    it('같은 이메일로 1분에 네 번째 코드 받기는 다른 곳(IP)에서 와도 RATE_LIMITED', async () => {
      // 준비
      const email = newEmail('one-mail');
      for (let i = 0; i < 3; i += 1) expect((await requestCode(email)).status).toBe(200);

      // 실행
      const fourth = await requestCode(email);

      // 확인
      expect(fourth.status).toBe(429);
      expect(await codeOf(fourth)).toBe('RATE_LIMITED');
      expect(localMailbox.list().filter((m) => m.to === email)).toHaveLength(3);
    });

    it('로그인 코드가 아닌 종류(비밀번호 찾기 등)로는 코드를 보내지 않는다', async () => {
      // 준비
      passTurnstileOnce();

      // 실행
      const res = await authPost(
        '/email-otp/send-verification-otp',
        { email: newEmail(), type: 'forget-password' },
        { 'X-Turnstile-Token': 'XXXX.DUMMY.TOKEN.XXXX', 'CF-Connecting-IP': '198.18.0.1' },
      );

      // 확인
      expect(res.status).toBe(400);
      expect(await codeOf(res)).toBe('VALIDATION');
      expect(localMailbox.list()).toHaveLength(0);
    });

    it('코드는 DB에 원문으로 저장되지 않는다', async () => {
      // 준비
      const email = newEmail();

      // 실행
      await requestCode(email);

      // 확인
      const rows = await getDb(env).select().from(verifications);
      const code = lastCodeFor(email);
      expect(rows.length).toBeGreaterThan(0);
      for (const row of rows) expect(row.value).not.toContain(code);
    });
  });

  describe('코드 적기', () => {
    it('맞는 코드를 적으면 처음 온 이메일은 계정이 생기고 로그인 쿠키를 준다', async () => {
      // 준비
      const email = newEmail('first');
      await requestCode(email);

      // 실행
      const res = await verifyCode(email, lastCodeFor(email));

      // 확인
      expect(res.status).toBe(200);
      expect(cookieOf(res)).toContain('isoroom.session_token=');
      const found = await getDb(env).select().from(users).where(eq(users.email, email));
      expect(found).toHaveLength(1);
      expect(found[0]!.emailVerified).toBe(true);
    });

    it('로그인 응답 본문에는 세션 토큰이 없고, 쿠키는 HttpOnly·SameSite=Lax다', async () => {
      // 준비
      const email = newEmail('cookie');
      await requestCode(email);

      // 실행
      const res = await verifyCode(email, lastCodeFor(email));

      // 확인
      const token = cookieOf(res).split('=')[1]!.split('.')[0]!;
      expect(await res.text()).not.toContain(token);
      const setCookie = res.headers
        .getSetCookie()
        .find((c) => c.startsWith('isoroom.session_token='));
      expect(setCookie).toMatch(/HttpOnly/i);
      expect(setCookie).toMatch(/SameSite=Lax/i);
    });

    it('세션에 IP·브라우저 정보를 남기지 않는다', async () => {
      // 준비
      const email = newEmail('no-ip');
      await requestCode(email);

      // 실행
      await verifyCode(email, lastCodeFor(email));

      // 확인
      const [user] = await getDb(env).select().from(users).where(eq(users.email, email));
      const rows = await getDb(env).select().from(sessions).where(eq(sessions.userId, user!.id));
      expect(rows).toHaveLength(1);
      expect(rows[0]).toMatchObject({ ipAddress: null, userAgent: null });
    });

    it('이미 있는 이메일은 대소문자가 달라도 새 계정 없이 같은 계정으로 로그인된다', async () => {
      // 준비
      const email = newEmail('again');
      await requestCode(email);
      await verifyCode(email, lastCodeFor(email));
      const upper = email.toUpperCase();
      await requestCode(upper);

      // 실행
      const res = await verifyCode(upper, lastCodeFor(email));

      // 확인
      expect(res.status).toBe(200);
      const found = await getDb(env).select().from(users).where(eq(users.email, email));
      expect(found).toHaveLength(1);
    });

    it('한 번 쓴 코드로는 다시 로그인할 수 없다', async () => {
      // 준비
      const email = newEmail();
      await requestCode(email);
      const code = lastCodeFor(email);
      await verifyCode(email, code);

      // 실행
      const res = await verifyCode(email, code);

      // 확인
      expect(res.status).toBe(400);
      expect(await codeOf(res)).toBe('LOGIN_CODE_INVALID');
    });

    it('같은 코드로 동시에 두 번 적어도 한 번만 로그인된다', async () => {
      // 준비
      const email = newEmail();
      await requestCode(email);
      const code = lastCodeFor(email);

      // 실행
      const results = await Promise.all([verifyCode(email, code), verifyCode(email, code)]);

      // 확인
      expect(results.map((r) => r.status).sort()).toEqual([200, 400]);
    });

    it('5분이 지난 코드로는 로그인할 수 없다', async () => {
      // 준비
      const email = newEmail();
      await requestCode(email);
      const code = lastCodeFor(email);
      // 만료 시각을 지난 시각(UTC 밀리초 0)으로 돌린다
      await env.DB.prepare('UPDATE verifications SET expires_at = 0 WHERE identifier = ?')
        .bind(`sign-in-otp-${email}`)
        .run();

      // 실행
      const res = await verifyCode(email, code);

      // 확인
      expect(res.status).toBe(400);
      expect(await codeOf(res)).toBe('LOGIN_CODE_EXPIRED');
    });

    it('틀린 코드는 LOGIN_CODE_INVALID이고, 3번 틀리면 맞는 코드도 LOGIN_CODE_EXPIRED다', async () => {
      // 준비
      const email = newEmail();
      await requestCode(email);
      const code = lastCodeFor(email);

      // 실행
      const wrong = [];
      for (let i = 0; i < 3; i += 1)
        wrong.push(await codeOf(await verifyCode(email, wrongCode(code))));
      const last = await verifyCode(email, code);

      // 확인
      expect(wrong).toEqual(['LOGIN_CODE_INVALID', 'LOGIN_CODE_INVALID', 'LOGIN_CODE_INVALID']);
      expect(last.status).toBe(400);
      expect(await codeOf(last)).toBe('LOGIN_CODE_EXPIRED');
    });

    it('다시 받으면 앞의 코드는 쓸 수 없고 새 코드로는 로그인된다', async () => {
      // 준비: 두 코드가 우연히 같을 수 있어 다를 때까지 받는다 (100만분의 1)
      const email = newEmail();
      await requestCode(email);
      const first = lastCodeFor(email);
      let second = first;
      while (second === first) {
        await requestCode(email);
        second = lastCodeFor(email);
      }

      // 실행
      const old = await verifyCode(email, first);
      const fresh = await verifyCode(email, second);

      // 확인
      expect(await codeOf(old)).toBe('LOGIN_CODE_INVALID');
      expect(fresh.status).toBe(200);
    });

    it('이메일 형식이 아니면 VALIDATION', async () => {
      // 실행
      const res = await verifyCode('not-an-email', '123456');

      // 확인
      expect(res.status).toBe(400);
      expect(await codeOf(res)).toBe('VALIDATION');
    });
  });

  describe('열어 둔 주소', () => {
    it('세션 확인 주소(get-session)는 열지 않는다 (토큰을 본문으로 주지 않음, 내 정보는 /api/me)', async () => {
      // 실행
      const res = await app.request('/api/auth/get-session', { headers: { Origin: ORIGIN } }, env);

      // 확인
      expect(res.status).toBe(404);
    });

    it('비밀번호 가입처럼 쓰지 않는 Better Auth 주소는 404', async () => {
      // 실행
      const res = await authPost('/sign-up/email', {
        email: newEmail(),
        password: 'password1234',
        name: 'x',
      });

      // 확인
      expect(res.status).toBe(404);
    });

    it('로그아웃하면 그 쿠키로는 로그인으로 보지 않는다', async () => {
      // 준비
      const email = newEmail();
      await requestCode(email);
      const cookie = cookieOf(await verifyCode(email, lastCodeFor(email)));

      // 실행
      const out = await authPost('/sign-out', {}, { Cookie: cookie });
      const me = await app.request('/api/me', { headers: { Cookie: cookie, Origin: ORIGIN } }, env);

      // 확인
      expect(out.status).toBe(200);
      expect(me.status).toBe(401);
    });
  });

  describe('로그', () => {
    it('로그에 이메일·코드·쿠키 값이 들어가지 않는다', async () => {
      // 준비
      const logged: unknown[] = [];
      for (const level of ['log', 'info', 'warn', 'error', 'debug'] as const) {
        vi.spyOn(console, level).mockImplementation((...args) => logged.push(args));
      }
      const email = newEmail('log');

      // 실행
      await requestCode(email);
      const code = lastCodeFor(email);
      await verifyCode(email, wrongCode(code));
      const ok = await verifyCode(email, code);
      const cookie = cookieOf(ok);

      // 확인
      const text = JSON.stringify(logged);
      expect(text).not.toContain(email);
      expect(text).not.toContain(code);
      expect(text).not.toContain(cookie.split('=')[1]!.slice(0, 16));
    });
  });
});
