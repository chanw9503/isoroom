import type { ReactNode } from 'react';

import type { LoginPurpose } from '../constants';
import { useCodeLogin } from '../hooks/use-code-login';
import { CodeExpired } from './code-expired';
import { CodeStep } from './code-step';
import { EmailStep } from './email-step';

export type EmailCodeLoginProps = {
  purpose: LoginPurpose;
  headingLevel: 'h1' | 'h2';
  summary?: ReactNode;
};

/** 이메일 코드 로그인 (ADR 38, 시안 v2). 예약자 정보·문의 자리에 그대로 들어간다 */
export function EmailCodeLogin({ purpose, headingLevel, summary }: EmailCodeLoginProps) {
  const login = useCodeLogin();
  const { progress } = login;

  if (login.step === 'email' || !progress) {
    return (
      <EmailStep login={login} purpose={purpose} headingLevel={headingLevel} summary={summary} />
    );
  }
  if (login.isExpired) {
    return <CodeExpired login={login} email={progress.email} headingLevel={headingLevel} />;
  }
  return <CodeStep login={login} email={progress.email} headingLevel={headingLevel} />;
}
