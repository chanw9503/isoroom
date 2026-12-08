import { errorNameOf, logFailure } from '../lib/logger';
import { resendChannel } from './email-channel';
import { localMailbox } from './local-mailbox';
import type { Mail, MailBindings, MailChannel } from './mail';

function channelOf(env: MailBindings): MailChannel {
  if (env.MAIL_CHANNEL === 'local') return localMailbox;
  if (!env.RESEND_API_KEY || !env.MAIL_FROM) throw new Error('MailNotConfigured');
  return resendChannel({ apiKey: env.RESEND_API_KEY, from: env.MAIL_FROM });
}

/**
 * 메일 하나를 보낸다. 실패해도 던지지 않고 false를 돌려준다 (메일 실패가 요청을 실패시키지 않게).
 * 실패 로그에는 MAIL_FAILED, 템플릿 이름, 에러 종류만 남긴다. 받는 주소·본문은 남기지 않는다 (절대 규칙 7).
 */
export async function sendMail(
  env: MailBindings,
  mail: Mail,
  { requestId }: { requestId: string },
): Promise<boolean> {
  try {
    await channelOf(env).send(mail);
    return true;
  } catch (thrown) {
    logFailure({
      requestId,
      code: 'MAIL_FAILED',
      route: `mail:${mail.template}`,
      errorName: errorNameOf(thrown),
    });
    return false;
  }
}
