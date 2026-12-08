import type { Mail, MailChannel } from './mail';

/** 로컬 메일함에 남기는 최대 개수 (오래된 것부터 버린다) */
const MAX_MAILS = 20;

const mails: Mail[] = [];

/**
 * 로컬 개발·e2e용 메일함. 밖으로 보내지 않고 이 isolate 메모리에만 둔다.
 * /api/dev/mails 로 본다 (MAIL_CHANNEL=local + localhost일 때만).
 */
export const localMailbox: MailChannel & { list(): Mail[]; clear(): void } = {
  async send(mail) {
    mails.unshift(mail);
    mails.length = Math.min(mails.length, MAX_MAILS);
  },
  /** 최근 것부터 */
  list: () => [...mails],
  clear: () => {
    mails.length = 0;
  },
};
