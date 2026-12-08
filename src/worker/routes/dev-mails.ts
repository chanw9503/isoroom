import { Hono } from 'hono';

import type { AppEnv } from '../env';
import { AppError } from '../errors/app-error';
import { isLocalRequest } from '../lib/local-request';
import { localMailbox } from '../notify/local-mailbox';

/**
 * 로컬 메일함 보기 (개발·e2e 전용, ADR 38). MAIL_CHANNEL=local이고 localhost 요청일 때만 열린다.
 * 미리보기·운영에서는 설정이 실수로 들어가도 주소가 localhost가 아니라 404다.
 */
export const devMails = new Hono<AppEnv>().get('/dev/mails', (c) => {
  if (c.env.MAIL_CHANNEL !== 'local' || !isLocalRequest(c.req.url)) throw new AppError('NOT_FOUND');
  const mails = localMailbox.list().map(({ template, to, subject, text }) => ({
    template,
    to,
    subject,
    text,
  }));
  return c.json({ mails });
});
