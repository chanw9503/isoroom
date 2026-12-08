import type { Mail, MailChannel } from './mail';

const RESEND_URL = 'https://api.resend.com/emails';
/** Resend가 이 시간 안에 답하지 않으면 끊는다 (메일 때문에 요청이 늦어지지 않게) */
const RESEND_TIMEOUT_MS = 5_000;

/** Resend 메일 채널. SDK 없이 API를 바로 부른다 (묶음 크기, 테스트에서 fetch 가로채기) */
export function resendChannel({ apiKey, from }: { apiKey: string; from: string }): MailChannel {
  return {
    async send(mail: Mail) {
      const abort = new AbortController();
      const timer = setTimeout(() => abort.abort(new Error('ResendTimeout')), RESEND_TIMEOUT_MS);
      const res = await fetch(RESEND_URL, {
        signal: abort.signal,
        method: 'POST',
        headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          from,
          to: [mail.to],
          subject: mail.subject,
          text: mail.text,
          html: mail.html,
        }),
      }).finally(() => clearTimeout(timer));
      // 응답 본문에는 받는 주소가 들어 있을 수 있어 읽지 않는다
      if (!res.ok) throw new Error('ResendRejected');
    },
  };
}
