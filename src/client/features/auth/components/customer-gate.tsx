import { useQuery } from '@tanstack/react-query';
import type { ReactNode } from 'react';

import type { Me } from '@shared/schemas/me';

import { meQueries } from '@client/api/queries/me-queries';
import { Button } from '@client/shared/ui/button';

import type { LoginPurpose } from '../constants';
import { EmailCodeLogin } from './email-code-login';
import { SignedInAs } from './signed-in-as';

export type CustomerGateProps = {
  purpose: LoginPurpose;
  headingLevel: 'h1' | 'h2';
  /** 로그인 화면에도 보여 줄 고른 방·시간 요약 */
  summary: ReactNode;
  /** 로그인한 뒤의 폼. account는 폼 위에 둘 "○○ 으로 예약해요 · 로그아웃" */
  children: (signedIn: { me: Me; account: ReactNode }) => ReactNode;
};

/**
 * 예약·문의는 로그인한 손님만 (ADR 38). 로그인 전이면 같은 자리에 이메일 코드 로그인을,
 * 로그인했으면 폼을 그린다. 신청이 401이면 손님 정보가 null로 바뀌어 다시 로그인으로 온다.
 */
export function CustomerGate({ purpose, headingLevel, summary, children }: CustomerGateProps) {
  const { data: me, isPending, isError, refetch } = useQuery(meQueries.detail());

  if (isPending) {
    return <div aria-label="로그인 확인 중" className="h-96 animate-pulse rounded-xl bg-surface" />;
  }
  if (isError) {
    return (
      <div role="alert" className="flex flex-col items-start gap-3">
        <p className="text-sub text-ink-sub">로그인 상태를 확인하지 못했어요.</p>
        <Button variant="secondary" onClick={() => void refetch()}>
          다시 시도
        </Button>
      </div>
    );
  }
  if (!me) {
    return <EmailCodeLogin purpose={purpose} headingLevel={headingLevel} summary={summary} />;
  }
  return children({ me, account: <SignedInAs email={me.email} purpose={purpose} /> });
}
