import { sendMail } from '@worker/notify/notifier';
import { localMailbox } from '@worker/notify/local-mailbox';
import { loginCodeMail } from '@worker/notify/templates/login-code';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const RESEND_ENV = {
  RESEND_API_KEY: 'test-only-resend-key',
  MAIL_FROM: '아이소룸 <no-reply@isoroom.test>',
};
const TO = 'sky@example.com';
const CODE = '384615';

describe('메일 보내기', () => {
  beforeEach(() => {
    localMailbox.clear();
  });
  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('Resend로 보낼 때', () => {
    it('로그인 코드 메일은 Resend에 받는 사람·제목·코드를 담아 보낸다', async () => {
      // 준비
      const fetchSpy = vi
        .spyOn(globalThis, 'fetch')
        .mockImplementation(async () => Response.json({ id: 'email-1' }));

      // 실행
      const sent = await sendMail(RESEND_ENV, loginCodeMail(TO, CODE), { requestId: 'req-1' });

      // 확인
      expect(sent).toBe(true);
      const [url, init] = fetchSpy.mock.calls[0]!;
      expect(String(url)).toBe('https://api.resend.com/emails');
      expect(new Headers(init?.headers).get('Authorization')).toBe('Bearer test-only-resend-key');
      const body = JSON.parse(String(init?.body)) as Record<string, unknown>;
      expect(body).toMatchObject({ from: RESEND_ENV.MAIL_FROM, to: [TO] });
      expect(body.subject).toContain(CODE);
      expect(body.text).toContain(CODE);
      expect(body.html).toContain(CODE);
    });

    it('Resend가 실패하면 MAIL_FAILED만 기록하고 받는 주소·코드는 로그에 없다', async () => {
      // 준비
      vi.spyOn(globalThis, 'fetch').mockImplementation(
        async () => new Response(`{"message":"bad ${TO}"}`, { status: 500 }),
      );
      const logged: unknown[] = [];
      for (const level of ['log', 'info', 'warn', 'error'] as const) {
        vi.spyOn(console, level).mockImplementation((...args) => logged.push(args));
      }

      // 실행
      const sent = await sendMail(RESEND_ENV, loginCodeMail(TO, CODE), { requestId: 'req-2' });

      // 확인
      expect(sent).toBe(false);
      const text = JSON.stringify(logged);
      expect(text).toContain('MAIL_FAILED');
      expect(text).toContain('login-code');
      expect(text).not.toContain(TO);
      expect(text).not.toContain(CODE);
    });

    it('네트워크가 끊겨도 던지지 않고 MAIL_FAILED를 기록한다', async () => {
      // 준비
      vi.spyOn(globalThis, 'fetch').mockRejectedValue(new TypeError(`fetch failed ${TO}`));
      const warn = vi.spyOn(console, 'error').mockImplementation(() => {});
      vi.spyOn(console, 'warn').mockImplementation(() => {});

      // 실행
      const sent = await sendMail(RESEND_ENV, loginCodeMail(TO, CODE), { requestId: 'req-3' });

      // 확인
      expect(sent).toBe(false);
      expect(JSON.stringify(warn.mock.calls)).not.toContain(TO);
    });
  });

  describe('로컬 메일함으로 보낼 때', () => {
    it('MAIL_CHANNEL=local이면 밖으로 보내지 않고 로컬 메일함에 남긴다', async () => {
      // 준비
      const fetchSpy = vi.spyOn(globalThis, 'fetch');

      // 실행
      const sent = await sendMail({ MAIL_CHANNEL: 'local' }, loginCodeMail(TO, CODE), {
        requestId: 'req-4',
      });

      // 확인
      expect(sent).toBe(true);
      expect(fetchSpy).not.toHaveBeenCalled();
      expect(localMailbox.list()).toEqual([
        expect.objectContaining({ to: TO, template: 'login-code' }),
      ]);
    });
  });
});

describe('로그인 코드 메일', () => {
  it('제목과 본문에 코드와 5분 안내가 있다', () => {
    // 실행
    const mail = loginCodeMail(TO, CODE);

    // 확인
    expect(mail.subject).toBe(`[아이소룸] 로그인 코드 ${CODE}`);
    expect(mail.text).toContain('5분');
    expect(mail.text).toContain('요청하지 않았다면');
  });
});
