import { useId } from 'react';

import { cn } from '@client/shared/lib/cn';

export type QuickTextFieldProps = {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  maxLength: number;
  /** 연락처면 'tel' (폰에서 숫자 자판) */
  type?: 'text' | 'tel';
  autoComplete?: string;
  /** 폰 자판의 Enter 키 모양 (다음 칸이 있으면 next, 마지막이면 done) */
  enterKeyHint?: 'next' | 'done';
  /** 꼭 넣어야 하는 칸 (이름표 옆에 "필수") */
  required?: boolean;
  /** 칸 아래 안내 (있으면 틀린 칸으로 표시) */
  error?: string | undefined;
  /** 놓일 자리에 따른 추가 모양 (PC 두 칸에서 왼쪽 선, 한 줄 전체) */
  className?: string | undefined;
};

/**
 * 예약 넣기 창의 한 줄 글 칸 (이름, 연락처, 메모). 이름표가 왼쪽에 있고 줄 높이는 다른 줄과 같다 (56px).
 * "필수"는 보이기만 하고, 읽기 프로그램에는 `required`로 알린다.
 */
export function QuickTextField({
  label,
  value,
  onChange,
  placeholder,
  maxLength,
  type = 'text',
  autoComplete,
  enterKeyHint,
  required,
  error,
  className,
}: QuickTextFieldProps) {
  const errorId = useId();
  return (
    <div className={cn('border-b border-rule', className)}>
      <label className="flex min-h-14 items-center gap-3 px-4">
        <span className="flex w-16 shrink-0 items-center gap-0.5 text-sub text-ink-muted">
          {label}
          {required && (
            <span aria-hidden className="text-caption font-bold text-danger">
              필수
            </span>
          )}
        </span>
        <input
          type={type}
          autoComplete={autoComplete}
          enterKeyHint={enterKeyHint}
          required={required}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? errorId : undefined}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          maxLength={maxLength}
          className="h-touch-min min-w-0 flex-1 scroll-mb-28 border-0 bg-transparent p-0 text-body font-semibold text-ink placeholder:font-normal placeholder:text-ink-muted focus:outline-none aria-invalid:shadow-[inset_0_-2px_0_var(--color-danger)]"
        />
      </label>
      {error && (
        <span
          id={errorId}
          className="block px-4 pb-2.5 pl-23 text-caption font-semibold text-danger"
        >
          {error}
        </span>
      )}
    </div>
  );
}
