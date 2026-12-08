import { useEffect, useId, useRef, useState, type FormEvent } from 'react';

import type { ApiError } from '@client/api/api-client';
import { toMessage } from '@client/api/error-messages';
import { InlineAlert } from '@client/shared/components/inline-alert';
import { useTurnstile } from '@client/shared/hooks/use-turnstile';
import { cn } from '@client/shared/lib/cn';
import { Button } from '@client/shared/ui/button';

import { LAST_MINUTE_MS, LOGIN_CODE_LENGTH } from '../constants';
import type { CodeLogin } from '../hooks/use-code-login';
import { CodeInput } from './code-input';

export type CodeStepProps = {
  login: CodeLogin;
  email: string;
  headingLevel: 'h1' | 'h2';
};

/** 5:00 꼴 */
function clockText(ms: number) {
  const seconds = Math.ceil(ms / 1000);
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}

function verifyErrorMessage(error: ApiError, attemptsLeft: number) {
  if (error.code === 'LOGIN_CODE_INVALID') {
    return `코드가 맞지 않아요. ${attemptsLeft}번 더 적을 수 있어요.`;
  }
  return toMessage(error);
}

/** 로그인 둘째 단계 (시안 B): 메일로 받은 여섯 자리 → 확인. 다시 받기는 30초 뒤 */
export function CodeStep({ login, email, headingLevel: Heading }: CodeStepProps) {
  const turnstile = useTurnstile();
  const [code, setCode] = useState('');
  const [isShort, setIsShort] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const errorId = useId();
  const { verifyError, isVerifying, isSending, remainingMs, resendInMs } = login;
  const isLastMinute = remainingMs <= LAST_MINUTE_MS;

  // 코드 단계에 오면(다시 열었을 때 포함) 바로 적을 수 있게
  useEffect(() => inputRef.current?.focus(), []);

  async function check(otp: string) {
    setIsShort(false);
    const isSignedIn = await login.verify(otp);
    if (!isSignedIn) {
      setCode('');
      inputRef.current?.focus();
    }
  }

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (code.length < LOGIN_CODE_LENGTH) {
      setIsShort(true);
      inputRef.current?.focus();
      return;
    }
    void check(code);
  }

  async function handleResend() {
    setCode('');
    await login.send(email, turnstile.getToken);
    inputRef.current?.focus();
  }

  const alert = isShort
    ? '여섯 자리를 모두 적어 주세요.'
    : verifyError
      ? verifyErrorMessage(verifyError, login.attemptsLeft)
      : login.sendError
        ? toMessage(login.sendError)
        : null;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <Heading className="text-page-title font-bold text-balance">
          메일로 받은 6자리 코드를 적어 주세요
        </Heading>
        <p className="text-sub break-all text-ink-sub">{`${email} 으로 보냈어요`}</p>
      </div>

      <form noValidate onSubmit={handleSubmit} className="flex flex-col gap-3">
        <CodeInput
          ref={inputRef}
          value={code}
          onChange={setCode}
          onComplete={(otp) => void check(otp)}
          isBusy={isVerifying}
          errorId={alert ? errorId : undefined}
        />
        {alert && <InlineAlert id={errorId}>{alert}</InlineAlert>}
        <p
          className={cn(
            'text-small font-semibold tabular-nums',
            isLastMinute ? 'text-danger' : 'text-ink',
          )}
        >{`남은 시간 ${clockText(remainingMs)}`}</p>
        {/* 남은 시간은 1분 남았을 때 한 번만 읽어 준다 (매초 읽으면 시끄럽다) */}
        <p aria-live="polite" className="sr-only">
          {isLastMinute ? '코드를 쓸 수 있는 시간이 1분 남았어요' : ''}
        </p>
        <Button type="submit" size="cta" disabled={isVerifying}>
          {isVerifying ? '확인하는 중' : '확인'}
        </Button>
      </form>

      <div className="flex flex-col">
        {/* 다시 받기에도 봇 검사가 붙는다. 의심스러울 때만 여기에 확인 상자가 뜬다 */}
        <div ref={turnstile.containerRef} />
        {resendInMs > 0 ? (
          <p className="flex min-h-11 items-center text-small text-ink-muted">
            {`${Math.ceil(resendInMs / 1000)}초 뒤 다시 받을 수 있어요`}
          </p>
        ) : (
          <Button
            type="button"
            variant="link"
            className="min-h-11 self-start px-0"
            disabled={isVerifying || isSending}
            onClick={() => void handleResend()}
          >
            코드 다시 받기
          </Button>
        )}
        <Button
          type="button"
          variant="link"
          className="min-h-11 self-start px-0"
          disabled={isVerifying}
          onClick={login.changeEmail}
        >
          이메일 바꾸기
        </Button>
        <p className="mt-1 text-caption text-ink-muted">메일이 안 오면 스팸함도 봐 주세요.</p>
      </div>
    </div>
  );
}
