import { useId, useState, type ClipboardEvent, type Ref } from 'react';

import { cn } from '@client/shared/lib/cn';

import { LOGIN_CODE_LENGTH } from '../constants';

export type CodeInputProps = {
  value: string;
  onChange: (digits: string) => void;
  /** 여섯 자리가 다 찼을 때 (자동 확인) */
  onComplete: (digits: string) => void;
  /** 확인하는 중이면 입력을 잠근다 */
  isBusy: boolean;
  /** 틀렸을 때 알림 문구 id */
  errorId?: string;
  ref?: Ref<HTMLInputElement>;
};

/** 숫자만 남기고 여섯 자리로 자른다. 메일에서 "384 615"처럼 붙여 넣어도 된다 */
function digitsOf(text: string) {
  return text.replace(/\D/g, '').slice(0, LOGIN_CODE_LENGTH);
}

/**
 * 로그인 코드 입력. 실제 입력칸은 하나이고(문자 자동 채우기·붙여넣기·화면 읽기),
 * 여섯 칸 그림은 그 위에 보이기만 한다 (aria-hidden).
 */
export function CodeInput({ value, onChange, onComplete, isBusy, errorId, ref }: CodeInputProps) {
  const id = useId();
  const [isFocused, setIsFocused] = useState(false);

  function accept(text: string) {
    const digits = digitsOf(text);
    onChange(digits);
    if (digits.length === LOGIN_CODE_LENGTH) onComplete(digits);
  }

  // maxLength에 걸려 붙여넣기가 잘리기 전에 숫자만 골라 넣는다
  function handlePaste(event: ClipboardEvent<HTMLInputElement>) {
    event.preventDefault();
    if (!isBusy) accept(event.clipboardData.getData('text'));
  }

  return (
    <div className="relative">
      <label htmlFor={id} className="sr-only">
        메일로 받은 6자리 코드
      </label>
      <input
        ref={ref}
        id={id}
        value={value}
        onChange={(event) => accept(event.target.value)}
        onPaste={handlePaste}
        onFocus={() => setIsFocused(true)}
        onBlur={() => setIsFocused(false)}
        inputMode="numeric"
        autoComplete="one-time-code"
        maxLength={LOGIN_CODE_LENGTH}
        readOnly={isBusy}
        aria-busy={isBusy}
        aria-invalid={errorId ? true : undefined}
        aria-describedby={errorId}
        className="absolute inset-0 z-10 h-full w-full bg-transparent text-base text-transparent caret-transparent outline-none selection:bg-transparent"
      />
      <div aria-hidden className="grid grid-cols-6 gap-2">
        {Array.from({ length: LOGIN_CODE_LENGTH }, (_, i) => {
          const isCurrent = isFocused && i === Math.min(value.length, LOGIN_CODE_LENGTH - 1);
          return (
            <span
              key={i}
              className={cn(
                'flex h-14 items-center justify-center rounded-lg border-2 border-field-border text-figure font-bold text-ink',
                errorId && 'border-danger',
                // 틀린 뒤에도 지금 적을 칸은 보이게
                isCurrent && 'border-ink',
                isBusy && 'text-ink-sub',
              )}
            >
              {value[i] ?? ''}
            </span>
          );
        })}
      </div>
    </div>
  );
}
