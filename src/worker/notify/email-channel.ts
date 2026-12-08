import type { Mail, MailChannel } from './mail';

const RESEND_URL = 'https://api.resend.com/emails';

/** Resend 메일 채널. SDK 없이 API를 바로 부른다 (묶음 크기, 테스트에서 fetch 가로채기) */
export function resendChannel({ apiKey, from }: { apiKey: string; from: string }): MailChannel {
  return {
    async send(mail: Mail) {
      const res = await fetch(RESEND_URL, {
        method: 'POST',
        headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          from,
          to: [mail.to],
          subject: mail.subject,
          text: mail.text,
          html: mail.html,
        }),
      });
      // 응답 본문에는 받는 주소가 들어 있을 수 있어 읽지 않는다
      if (!res.ok) throw new Error('ResendRejected');
    },
  };
}
