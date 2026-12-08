import { app } from '@worker/app';
import { localMailbox } from '@worker/notify/local-mailbox';
import { loginCodeMail } from '@worker/notify/templates/login-code';
import { env } from 'cloudflare:workers';
import { beforeEach, describe, expect, it } from 'vitest';

const LOCAL_URL = 'http://localhost:5173/api/dev/mails';

describe('로컬 메일함 보기', () => {
  beforeEach(async () => {
    localMailbox.clear();
    await localMailbox.send(loginCodeMail('sky@example.com', '384615'));
  });

  it('MAIL_CHANNEL=local이고 localhost 요청이면 받은 메일을 최근 것부터 보여 준다', async () => {
    // 준비
    await localMailbox.send(loginCodeMail('sea@example.com', '111222'));

    // 실행
    const res = await app.request(LOCAL_URL, {}, { ...env, MAIL_CHANNEL: 'local' });

    // 확인
    expect(res.status).toBe(200);
    const body = (await res.json()) as { mails: { to: string; text: string }[] };
    expect(body.mails.map((m) => m.to)).toEqual(['sea@example.com', 'sky@example.com']);
    expect(body.mails[1]!.text).toContain('384615');
  });

  it('MAIL_CHANNEL이 local이 아니면 404', async () => {
    // 실행
    const res = await app.request(LOCAL_URL, {}, { ...env, MAIL_CHANNEL: undefined });

    // 확인
    expect(res.status).toBe(404);
  });

  it('localhost가 아닌 주소로 오면 local이어도 404', async () => {
    // 실행
    const res = await app.request(
      'https://isoroom.example/api/dev/mails',
      {},
      { ...env, MAIL_CHANNEL: 'local' },
    );

    // 확인
    expect(res.status).toBe(404);
  });
});
