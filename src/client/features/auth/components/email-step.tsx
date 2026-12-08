import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';

import { createBookingBodySchema } from '@shared/schemas/booking';

import type { ApiError } from '@client/api/api-client';
import { toMessage } from '@client/api/error-messages';
import { GuestField } from '@client/shared/components/guest-field';
import { RequiredAgreements } from '@client/shared/components/required-agreements';
import { useAgreements } from '@client/shared/hooks/use-agreements';
import { InlineAlert } from '@client/shared/components/inline-alert';
import { useTurnstile } from '@client/shared/hooks/use-turnstile';
import { Button } from '@client/shared/ui/button';

import { PURPOSE_OBJECT, type LoginPurpose } from '../constants';
import type { CodeLogin } from '../hooks/use-code-login';

/** 로그인은 이메일만 받으므로 회원용 개인정보 동의를 받는다 (환불 규정은 예약 폼에서) */
const LOGIN_AGREEMENTS = ['age', 'memberPrivacy'] as const;

/** 예약 신청과 같은 이메일 규칙 */
const emailSchema = createBookingBodySchema.shape.email;

export type EmailStepProps = {
  login: CodeLogin;
  purpose: LoginPurpose;
  headingLevel: 'h1' | 'h2';
  /** 고른 방·시간 요약 (로그인 뒤에도 같은 자리) */
  summary: ReactNode;
};

function sendErrorMessage(error: ApiError) {
  if (error.code === 'RATE_LIMITED') return '잠시 뒤 다시 받아 주세요.';
  return toMessage(error);
}

/** 로그인 첫 단계 (시안 A): 이메일 → 필수 동의 → 코드 받기 */
export function EmailStep({ login, purpose, headingLevel: Heading, summary }: EmailStepProps) {
  const agreements = useAgreements(LOGIN_AGREEMENTS);
  const turnstile = useTurnstile();
  const [email, setEmail] = useState(login.progress?.email ?? '');
  const [isEmailInvalid, setIsEmailInvalid] = useState(false);
  const emailRef = useRef<HTMLInputElement>(null);
  const trimmed = email.trim();

  // 코드 단계에서 "이메일 바꾸기"로 돌아왔으면 이메일 칸에서 바로 고치게 (처음 열 때는 옮기지 않음)
  const [hasCodeBefore] = useState(() => login.progress !== null);
  useEffect(() => {
    if (hasCodeBefore) emailRef.current?.focus();
  }, [hasCodeBefore]);

  const send = agreements.guard(async () => login.send(trimmed, turnstile.getToken));

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (!emailSchema.safeParse(trimmed).success) {
      setIsEmailInvalid(true);
      agreements.showError();
      emailRef.current?.focus();
      return;
    }
    setIsEmailInvalid(false);
    await send(undefined);
  }

  const error = login.sendError;
  const canReturnToCode = error?.code === 'RATE_LIMITED' && login.canReturnToCode(trimmed);

  return (
    <form noValidate onSubmit={(event) => void handleSubmit(event)} className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <Heading className="text-page-title font-bold text-balance">
          이메일로 시작하고 {PURPOSE_OBJECT[purpose]} 이어 가요
        </Heading>
        <p className="text-sub text-ink-sub">
          이메일로 받은 코드만 적으면 돼요. 비밀번호는 없어요.
        </p>
      </div>

      {summary}

      <GuestField
        ref={emailRef}
        id="login-email"
        label="이메일"
        type="email"
        inputMode="email"
        autoComplete="email"
        placeholder="example@email.com"
        value={email}
        onChange={(event) => setEmail(event.target.value)}
        error={isEmailInvalid ? '메일 주소를 확인해 주세요' : undefined}
      />

      <RequiredAgreements
        agreements={agreements}
        action="로그인"
        privacySummary={
          <>
            <p>받는 것: 이메일</p>
            <p>쓰는 곳: 로그인, 예약·문의 안내</p>
            <p>보관: 탈퇴할 때까지</p>
          </>
        }
      />

      {/* 보이지 않는 봇 검사. 의심스러울 때만 버튼 바로 위에 확인 상자가 뜬다 */}
      <div ref={turnstile.containerRef} />

      {/* 버튼은 아래에 고정하지 않는다 (인앱 브라우저 아래 바, 시안 v2 리뷰). 홈 표시줄 여백만 둔다 */}
      <div className="flex flex-col gap-3 pb-[calc(16px+env(safe-area-inset-bottom))] lg:pb-0">
        {error && (
          <InlineAlert>
            {sendErrorMessage(error)}
            {canReturnToCode && ' 앞서 보낸 메일의 코드를 적어도 돼요.'}
          </InlineAlert>
        )}
        {canReturnToCode ? (
          <Button type="button" size="cta" onClick={login.returnToCode}>
            받은 코드 적기
          </Button>
        ) : (
          <Button type="submit" size="cta" disabled={login.isSending}>
            {login.isSending ? '보내는 중' : '코드 받기'}
          </Button>
        )}
      </div>
    </form>
  );
}
