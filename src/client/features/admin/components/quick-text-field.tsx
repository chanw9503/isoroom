import { useId } from 'react';

export type QuickTextFieldProps = {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  maxLength: number;
  /** 연락처면 'tel' (폰에서 숫자 자판) */
  type?: 'text' | 'tel';
  autoComplete?: string;
  required?: boolean;
  /** 칸 아래 안내 (있으면 틀린 칸으로 표시) */
  error?: string;
};

/** 빠른 입력의 한 줄 글 칸 (이름, 메모). 밑줄만 있는 칸 */
export function QuickTextField({
  label,
  value,
  onChange,
  placeholder,
  maxLength,
  type = 'text',
  autoComplete,
  required,
  error,
}: QuickTextFieldProps) {
  const errorId = useId();
  return (
    <div className="min-w-0">
      <label className="block">
        <span className="text-caption text-ink-muted">{label}</span>
        <input
          type={type}
          autoComplete={autoComplete}
          required={required}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? errorId : undefined}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          maxLength={maxLength}
          className="block h-touch-min w-full min-w-0 scroll-mb-28 border-0 border-b border-field-border bg-transparent p-0 text-body text-ink placeholder:text-ink-muted focus:border-b-2 focus:border-ink focus:outline-none aria-invalid:border-danger"
        />
      </label>
      {error && (
        <span id={errorId} className="mt-1 block text-caption text-danger">
          {error}
        </span>
      )}
    </div>
  );
}
