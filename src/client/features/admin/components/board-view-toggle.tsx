import { cn } from '@client/shared/lib/cn';

export type BoardViewToggleProps = {
  isWeek: boolean;
  /** 하루면 undefined, 주면 'week' (주소의 `?view=`) */
  onChange: (view: 'week' | undefined) => void;
};

const OPTIONS = [
  { label: '하루', view: undefined },
  { label: '주', view: 'week' },
] as const;

/** 예약판 보기 고르기: 하루 / 주. 눈에는 작게, 누르는 영역은 위아래로 늘려 44px (ADR 33) */
export function BoardViewToggle({ isWeek, onChange }: BoardViewToggleProps) {
  return (
    <fieldset className="inline-flex gap-0.5 rounded-lg border border-control-border p-0.5">
      <legend className="sr-only">보기</legend>
      {OPTIONS.map(({ label, view }) => {
        const isPressed = (view === 'week') === isWeek;
        return (
          <button
            key={label}
            type="button"
            aria-pressed={isPressed}
            onClick={() => onChange(view)}
            className={cn(
              'relative h-7 min-w-11 rounded-md px-3 text-small font-semibold lg:h-6.5 lg:min-w-0 lg:px-2.5',
              'after:absolute after:inset-x-0 after:-inset-y-2 lg:after:hidden',
              'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink',
              isPressed ? 'bg-ink text-paper' : 'text-ink-sub hover:bg-surface',
            )}
          >
            {label}
          </button>
        );
      })}
    </fieldset>
  );
}
