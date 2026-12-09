import { useQuery } from '@tanstack/react-query';
import { useEffect, useRef, type ReactNode } from 'react';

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
  summary?: ReactNode;
  /** 로그아웃한 뒤 (이 탭에 남은 입력을 지운다) */
  onSignedOut: () => void;
  /** 로그인한 뒤의 폼. account는 폼 위에 둘 "○○ 으로 예약해요 · 로그아웃" */
  children: (signedIn: { me: Me; account: ReactNode }) => ReactNode;
};

/**
 * 예약·문의는 로그인한 손님만 (ADR 38). 로그인 전이면 같은 자리에 이메일 코드 로그인을,
 * 로그인했으면 폼을 그린다. 신청이 401이면 손님 정보가 null로 바뀌어 다시 로그인으로 온다.
 */
export function CustomerGate({
  purpose,
  headingLevel,
  summary,
  onSignedOut,
  children,
}: CustomerGateProps) {
  const { data: me, isError, refetch } = useQuery(meQueries.detail());
  const containerRef = useRef<HTMLDivElement>(null);
  const signedInAs = me === undefined ? undefined : (me?.email ?? null);
  const previous = useRef(signedInAs);

  // 로그인·로그아웃·401로 같은 자리가 통째로 바뀌면 새 화면 제목으로 포커스를 옮긴다
  // (누른 버튼이 사라져 포커스가 길을 잃지 않게. 처음 그릴 때는 옮기지 않는다)
  useEffect(() => {
    const before = previous.current;
    previous.current = signedInAs;
    if (before === undefined || signedInAs === undefined || before === signedInAs) return;
    const heading = containerRef.current?.querySelector<HTMLElement>('h1, h2');
    if (!heading) return;
    heading.tabIndex = -1;
    heading.classList.add('outline-none');
    heading.focus();
  }, [signedInAs]);

  // 이미 받은 손님 정보가 있으면 다시 묻다 실패해도 쓰던 화면을 그대로 둔다
  if (me === undefined) {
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
    return (
      <output className="block h-96 animate-pulse rounded-xl bg-surface">
        <span className="sr-only">로그인 확인 중</span>
      </output>
    );
  }

  return (
    <div ref={containerRef} className="flex flex-1 flex-col">
      {me ? (
        children({
          me,
          account: <SignedInAs email={me.email} purpose={purpose} onSignedOut={onSignedOut} />,
        })
      ) : (
        <EmailCodeLogin purpose={purpose} headingLevel={headingLevel} summary={summary} />
      )}
    </div>
  );
}
