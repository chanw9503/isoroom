import { useEffect, useRef } from 'react';

import { toMessage } from '@client/api/error-messages';
import { InlineAlert } from '@client/shared/components/inline-alert';
import { useTurnstile } from '@client/shared/hooks/use-turnstile';
import { Button } from '@client/shared/ui/button';

import type { CodeLogin } from '../hooks/use-code-login';

export type CodeExpiredProps = {
  login: CodeLogin;
  email: string;
  headingLevel: 'h1' | 'h2';
};

/** 코드를 더 쓸 수 없음 (시안 B-2): 5분이 지났거나 세 번 틀림 → 같은 이메일로 새 코드 받기 */
export function CodeExpired({ login, email, headingLevel: Heading }: CodeExpiredProps) {
  const turnstile = useTurnstile();
  const headingRef = useRef<HTMLHeadingElement>(null);

  // 코드 칸이 사라지므로 바뀐 내용을 처음부터 읽게 제목으로 포커스를 옮긴다
  useEffect(() => headingRef.current?.focus(), []);

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <Heading ref={headingRef} tabIndex={-1} className="text-page-title font-bold outline-none">
          코드를 다시 받아 주세요
        </Heading>
        <p className="text-sub text-ink-sub">
          시간이 지났거나 여러 번 틀렸어요. 고른 방과 시간은 그대로예요.
        </p>
      </div>

      <div className="flex flex-col gap-3">
        <div ref={turnstile.containerRef} />
        {login.sendError && <InlineAlert>{toMessage(login.sendError)}</InlineAlert>}
        <Button
          type="button"
          size="cta"
          // 긴 이메일도 버튼 안에서 줄을 바꾼다
          className="h-auto min-h-cta py-3 break-all whitespace-normal"
          disabled={login.isSending}
          onClick={() => void login.send(email, turnstile.getToken)}
        >
          {login.isSending ? '보내는 중' : `${email} 으로 새 코드 받기`}
        </Button>
        <Button
          type="button"
          variant="link"
          className="min-h-11 self-start px-0"
          onClick={login.changeEmail}
        >
          이메일 바꾸기
        </Button>
      </div>
    </div>
  );
}
