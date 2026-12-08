/** 메일 템플릿 이름. 실패 로그에는 받는 주소 대신 이 이름만 남긴다 (절대 규칙 7) */
export type MailTemplate = 'login-code';

export type Mail = {
  template: MailTemplate;
  to: string;
  subject: string;
  text: string;
  html: string;
};

/** 메일을 실제로 내보내는 길 하나 (Resend, 로컬 메일함). 실패하면 던진다 */
export type MailChannel = {
  send(mail: Mail): Promise<void>;
};

/** 메일 설정. MAIL_CHANNEL=local은 로컬 개발 서버만 넣는다 (scripts/local-dev-worker.ts) */
export type MailBindings = {
  MAIL_CHANNEL?: string;
  MAIL_FROM?: string;
  RESEND_API_KEY?: string;
};
