import { cn } from '@client/shared/lib/cn';

export type PaidSwitchProps = {
  /** 켜짐 = 입금 받음(확정), 꺼짐 = 입금 대기 */
  isPaid: boolean;
  onChange: (isPaid: boolean) => void;
};

/** 예약 넣기 창의 "입금 받았어요" 스위치. 끄면 입금 대기로 저장한다 */
export function PaidSwitch({ isPaid, onChange }: PaidSwitchProps) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={isPaid}
      onClick={() => onChange(!isPaid)}
      className="flex min-h-14 w-full items-center gap-3 border-b border-rule px-4 text-left focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ink"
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
  );
}
