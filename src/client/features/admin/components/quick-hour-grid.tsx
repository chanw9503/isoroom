import type { HourRange } from '@client/lib/hour-range';
import { cn } from '@client/lib/cn';
import { hourLabel } from '@client/lib/kst-format';

import type { QuickCell } from '../utils/quick';
import { ADMIN_STATUS_LABEL } from '../utils/format';

export type QuickHourGridProps = {
  cells: readonly QuickCell[];
  range: HourRange | null;
  /** 이전 날짜·방의 칸을 보여주는 중: 누를 수 없음 */
  isStale: boolean;
  onTap: (cell: QuickCell) => void;
};

/**
 * 빠른 입력 시간칸 (폰 3열 56px, PC 6열 48px. 손님 시간칸과 같은 모양).
 * 찬 칸·지난 칸은 `aria-disabled`라 포커스와 누르기는 되고(누르면 누구 예약인지 안내), 골라지지 않는다.
 */
export function QuickHourGrid({ cells, range, isStale, onTap }: QuickHourGridProps) {
  return (
    <fieldset
      aria-label="시간칸"
      aria-busy={isStale}
      className="m-0 grid min-w-0 grid-cols-3 gap-2 border-0 p-0 lg:grid-cols-6"
    >
      {cells.map((cell) => {
        const isSelected = range !== null && cell.hour >= range.from && cell.hour < range.to;
        const reason = reasonOf(cell);
        return (
          <button
            key={cell.hour}
            type="button"
            aria-label={reason ? `${hourLabel(cell.hour)} ${reason.spoken}` : hourLabel(cell.hour)}
            aria-pressed={reason ? undefined : isSelected}
            aria-disabled={reason || isStale ? true : undefined}
            onClick={() => {
              if (!isStale) onTap(cell);
            }}
            className={cn(
              'flex h-14 flex-col items-center justify-center gap-0.5 rounded-lg border text-body font-semibold lg:h-12',
              'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink',
              isSelected
                ? 'border-ink bg-ink text-on-ink'
                : 'border-control-border bg-card text-ink',
              cell.state === 'past' && 'border-rule font-normal text-ink-muted/70',
              cell.state === 'taken' &&
                cell.booking.status === 'confirmed' &&
                'border-transparent bg-status-busy-bg font-medium',
              cell.state === 'taken' &&
                cell.booking.status !== 'confirmed' &&
                'border-transparent bg-status-held-bg font-medium text-status-held-ink',
              isStale && !reason && !isSelected && 'text-ink-muted',
            )}
          >
            {hourLabel(cell.hour)}
            {reason && (
              <span
                aria-hidden
                className={cn(
                  'text-[11px] leading-3 font-semibold',
                  cell.state === 'taken' &&
                    cell.booking.status === 'confirmed' &&
                    'text-status-busy-ink',
                  cell.state === 'past' && 'font-medium',
                )}
              >
                {reason.shown}
              </span>
            )}
          </button>
        );
      })}
    </fieldset>
  );
}

/** 누를 수 없는 칸의 이유: 칸에 보이는 글자와 읽기 프로그램이 읽는 말 */
function reasonOf(cell: QuickCell): { shown: string; spoken: string } | null {
  if (cell.state === 'past') return { shown: '지난 시간', spoken: '지난 시간' };
  if (cell.state === 'free') return null;
  const status = ADMIN_STATUS_LABEL[cell.booking.status];
  return { shown: status, spoken: `이미 있음, ${status}` };
}
