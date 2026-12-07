import { cn } from '@client/shared/lib/cn';
import { hourLabel } from '@client/shared/lib/kst-format';

export type HourChip = { hour: number; isPast: boolean; isFull: boolean };

export type HourChipsProps = {
  chips: readonly HourChip[];
  /** 지금 고른 시간 (다른 날을 보고 있으면 없음) */
  selected: number | undefined;
  /** 그날 시간표를 불러오는 중이면 아무것도 누를 수 없다 */
  isLoading: boolean;
  onSelect: (hour: number) => void;
};

/** 시작 시간 칸: 10:00~21:00, 3개씩. 시간은 한 번만 쓰고, 빈 방 수는 지도가 보여준다. */
export function HourChips({ chips, selected, isLoading, onSelect }: HourChipsProps) {
  return (
    <fieldset aria-label="시작 시간" aria-busy={isLoading} className="grid grid-cols-3 gap-2">
      {chips.map(({ hour, isPast, isFull }) => {
        const isSelected = hour === selected;
        const reason = isPast ? '지난 시간' : isFull ? '마감' : undefined;
        return (
          <button
            key={hour}
            type="button"
            aria-label={reason ? `${hourLabel(hour)} ${reason}` : hourLabel(hour)}
            aria-pressed={isSelected}
            disabled={isLoading || Boolean(reason)}
            onClick={() => onSelect(hour)}
            className={cn(
              'flex h-control flex-col items-center justify-center rounded-md border text-body font-semibold',
              isSelected
                ? 'border-ink bg-ink text-on-ink'
                : 'border-control-border bg-card text-ink',
              isFull && !isPast && 'border-surface bg-surface font-normal text-ink-muted',
              isPast && 'border-rule bg-card font-normal text-rule',
              isLoading && !reason && 'text-ink-muted',
            )}
          >
            {hourLabel(hour)}
            {isFull && !isPast && <span className="text-[11px] leading-3 font-medium">마감</span>}
          </button>
        );
      })}
    </fieldset>
  );
}
