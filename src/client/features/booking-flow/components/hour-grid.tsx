import { cn } from '@client/shared/lib/cn';
import { hourLabel } from '@client/shared/lib/kst-format';
import type { HourCell, HourCellState } from '@client/shared/lib/room-day';

import type { HourRange } from '../types';

export type HourGridProps = {
  cells: readonly HourCell[];
  range: HourRange | null;
  /** 이전 날짜 칸을 보여주는 중: 누를 수 없음 */
  isStale: boolean;
  onTap: (hour: number) => void;
};

/** 누를 수 없는 칩의 이유. 글자로도 보인다 (색만으로 나누지 않음, ADR 23) */
const REASON: Record<Exclude<HourCellState, 'free'>, string> = {
  past: '지난 시간',
  pending: '예약 중',
  booked: '예약됨',
};

/**
 * 하루 시간 칩 (3×4, 홈 날짜·시간 창과 같은 모양). 한 칩이 1시간이고,
 * 시작과 끝을 차례로 누르면 그 사이가 골라진다.
 */
export function HourGrid({ cells, range, isStale, onTap }: HourGridProps) {
  return (
    <div className="flex flex-col gap-3.5">
      <Legend />
      <fieldset
        aria-label="시간칸"
        aria-busy={isStale}
        className="m-0 grid min-w-0 grid-cols-3 gap-2 border-0 p-0"
      >
        {cells.map(({ hour, state }) => {
          const isSelected = range !== null && hour >= range.from && hour < range.to;
          const reason = state === 'free' ? undefined : REASON[state];
          return (
            <button
              key={hour}
              type="button"
              aria-label={reason ? `${hourLabel(hour)} ${reason}` : hourLabel(hour)}
              aria-pressed={reason ? undefined : isSelected}
              disabled={isStale || Boolean(reason)}
              onClick={() => onTap(hour)}
              className={cn(
                'flex h-14 flex-col items-center justify-center gap-0.5 rounded-lg border text-body font-semibold transition-transform duration-(--duration-press) active:scale-[0.98] motion-reduce:transition-none lg:h-12',
                isSelected
                  ? 'border-ink bg-ink text-on-ink'
                  : 'border-control-border bg-card text-ink',
                state === 'booked' &&
                  'border-transparent bg-status-busy-bg font-medium text-ink-muted',
                state === 'pending' &&
                  'border-transparent bg-status-held-bg font-medium text-status-held-ink',
                state === 'past' && 'border-rule bg-card font-normal text-rule',
                isStale && !reason && !isSelected && 'text-ink-muted',
              )}
            >
              {hourLabel(hour)}
              {(state === 'booked' || state === 'pending') && (
                <span
                  aria-hidden
                  className={cn(
                    'text-[11px] leading-3 font-medium',
                    state === 'booked' && 'text-status-busy-ink',
                  )}
                >
                  {REASON[state]}
                </span>
              )}
            </button>
          );
        })}
      </fieldset>
      <p className="text-caption text-ink-muted">한 칸이 1시간이에요. 이어서 누르면 늘어나요.</p>
    </div>
  );
}

function Legend() {
  return (
    <ul aria-hidden className="m-0 flex list-none gap-3.5 p-0 text-caption text-ink-muted">
      <li className="flex items-center gap-1.5">
        <span className="size-2.5 rounded-[3px] bg-ink" />
        고른 시간
      </li>
      <li className="flex items-center gap-1.5">
        <span className="size-2.5 rounded-[3px] bg-status-held-bg ring-1 ring-status-held-ink/25 ring-inset" />
        예약 중
      </li>
      <li className="flex items-center gap-1.5">
        <span className="size-2.5 rounded-[3px] bg-status-busy-bg ring-1 ring-status-busy-ink/20 ring-inset" />
        예약됨
      </li>
    </ul>
  );
}
