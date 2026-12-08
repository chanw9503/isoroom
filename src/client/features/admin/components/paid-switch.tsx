import { useId } from 'react';

import { cn } from '@client/shared/lib/cn';

export type PaidSwitchProps = {
  /** 켜짐 = 입금 받음(확정), 꺼짐 = 입금 대기 */
  isPaid: boolean;
  onChange: (isPaid: boolean) => void;
  /** 꺼졌을 때 스위치 바로 아래에 보이는 안내 (스위치 설명으로도 읽힌다) */
  pendingNote: string;
};

/** 예약 넣기 창의 "입금 받았어요" 스위치. 끄면 입금 대기로 저장한다 */
export function PaidSwitch({ isPaid, onChange, pendingNote }: PaidSwitchProps) {
  const noteId = useId();
  return (
    <div className="border-b border-rule">
      <button
        type="button"
        role="switch"
        aria-checked={isPaid}
        aria-describedby={isPaid ? undefined : noteId}
        onClick={() => onChange(!isPaid)}
        className="flex min-h-14 w-full items-center gap-3 px-4 text-left focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ink"
      >
        <span className="flex-1 text-body font-semibold text-ink">입금 받았어요</span>
        <span
          aria-hidden
          className={cn(
            'relative h-7.5 w-12.5 shrink-0 rounded-full transition-colors motion-reduce:transition-none',
            isPaid ? 'bg-ink' : 'bg-control-border',
          )}
        >
          <span
            className={cn(
              'absolute top-0.75 size-6 rounded-full bg-card shadow-sm transition-[left] motion-reduce:transition-none',
              isPaid ? 'left-5.75' : 'left-0.75',
            )}
          />
        </span>
      </button>
      {!isPaid && (
        <p id={noteId} className="-mt-1 px-4 pb-3 text-small text-status-held-ink">
          {pendingNote}
        </p>
      )}
    </div>
  );
}
