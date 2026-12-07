import type { ComponentProps } from 'react';

export type GuestTextAreaProps = ComponentProps<'textarea'> & {
  id: string;
  label: string;
  isOptional?: boolean;
  error?: string | undefined;
};

/** 여러 줄 입력칸. 모양은 GuestField와 같은 밑줄 하나 (ADR 23) */
export function GuestTextArea({
  id,
  label,
  isOptional = false,
  error,
  ...textarea
}: GuestTextAreaProps) {
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="text-sub font-medium text-ink-sub">
        {label}
        {isOptional && <span className="font-normal text-ink-muted"> (선택)</span>}
      </label>
      <textarea
        id={id}
        rows={2}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${id}-error` : undefined}
        className="w-full resize-none border-0 border-b-2 border-field-border bg-transparent px-0 py-2 text-body font-medium text-ink outline-none placeholder:text-ink-muted focus:border-ink aria-invalid:border-danger"
        {...textarea}
      />
      {error && (
        <p id={`${id}-error`} className="text-small font-medium text-danger">
          {error}
        </p>
      )}
    </div>
  );
}
