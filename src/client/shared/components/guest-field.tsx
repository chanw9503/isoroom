import type { ComponentProps } from 'react';

export type GuestFieldProps = ComponentProps<'input'> & {
  id: string;
  label: string;
  hint?: string;
  error?: string;
};

/** 밑줄 하나짜리 입력칸 (ADR 23). 오류 문구는 칸 바로 아래 */
export function GuestField({ id, label, hint, error, ...input }: GuestFieldProps) {
  const describedBy = error ? `${id}-error` : hint ? `${id}-hint` : undefined;
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="text-sub font-medium text-ink-sub">
        {label}
      </label>
      <input
        id={id}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy}
        className="h-12 w-full border-0 border-b-2 border-field-border bg-transparent px-0 text-field font-semibold text-ink outline-none placeholder:text-ink-muted focus:border-ink aria-invalid:border-danger"
        {...input}
      />
      {error ? (
        <p id={`${id}-error`} className="text-small font-medium text-danger">
          {error}
        </p>
      ) : (
        hint && (
          <p id={`${id}-hint`} className="text-caption text-ink-muted">
            {hint}
          </p>
        )
      )}
    </div>
  );
}
