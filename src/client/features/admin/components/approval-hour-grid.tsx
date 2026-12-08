import { cn } from '@client/shared/lib/cn';
import { hourLabel } from '@client/shared/lib/kst-format';

import { ADMIN_STATUS_LABEL } from '../utils/format';
import type { ApprovalCell } from '../utils/inquiry';

export type ApprovalHourGridProps = {
  cells: readonly ApprovalCell[];
  /** 이전 날짜의 칸을 보여주는 중: 누를 수 없음 */
  isStale: boolean;
  /** 예약 넣기 창: 한 줄 6칸, 44px, 칸 아래 작은 글자 없이 (찬 칸은 빗금, 읽기 프로그램에는 그대로 알린다) */
  isCompact?: boolean;
  /** 묶음 설명 (예: "시작 칸을 눌러요") */
  describedBy?: string;
  onTap: (cell: ApprovalCell) => void;
};

/**
 * 아트홀 승인 시간칸 (빠른 입력과 같은 모양·같은 고르기 방식, 시안 4-6·4-12).
 * 고른 시간 뒤 한 칸은 빗금 "정리 시간", 고른 칸이나 정리 칸이 다른 예약과 겹치면 "겹침".
 * 찬 칸·지난 칸은 `aria-disabled`라 포커스는 되고 골라지지 않는다.
 */
export function ApprovalHourGrid({
  cells,
  isStale,
  isCompact = false,
  describedBy,
  onTap,
}: ApprovalHourGridProps) {
  return (
    <fieldset
      aria-label="시간칸"
      aria-busy={isStale}
      aria-describedby={describedBy}
      className={cn(
        'm-0 grid min-w-0 border-0 p-0',
        isCompact ? 'grid-cols-6 gap-1.5' : 'grid-cols-3 gap-2 lg:grid-cols-4',
      )}
    >
      {cells.map((cell) => {
        const isSelected = cell.role === 'selected';
        const text = textOf(cell);
        const isBlocked = cell.state !== 'free' && !isSelected;
        return (
          <button
            key={cell.hour}
            type="button"
            aria-label={text ? `${hourLabel(cell.hour)} ${text.spoken}` : hourLabel(cell.hour)}
            aria-pressed={isBlocked || cell.role === 'cleanup' ? undefined : isSelected}
            aria-disabled={isBlocked || isStale ? true : undefined}
            onClick={() => {
              if (!isStale) onTap(cell);
            }}
            className={cn(
              'flex min-w-0 flex-col items-center justify-center gap-0.5 rounded-lg border font-semibold',
              isCompact ? 'h-touch-min text-sub tabular-nums' : 'h-14 text-body',
              'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink',
              'border-control-border bg-card text-ink',
              isSelected && 'border-ink bg-ink text-on-ink',
              cell.role === 'cleanup' &&
                'bg-[repeating-linear-gradient(135deg,var(--color-surface)_0_8px,var(--color-card)_8px_16px)] font-medium',
              cell.state === 'past' && 'border-rule font-normal text-ink-muted',
              cell.state === 'taken' &&
                cell.role === null &&
                'border-transparent bg-status-busy-bg font-medium',
              isCompact &&
                cell.state === 'taken' &&
                cell.role === null &&
                'bg-[repeating-linear-gradient(135deg,var(--color-rule)_0_3px,var(--color-surface)_3px_7px)] text-ink-muted',
              // 고른 칸은 겹쳐도 고른 모양(검정)을 지키고, 빨간 테두리와 "겹침"을 더한다
              cell.overlap && 'border-2 border-danger ring-2 ring-danger ring-offset-2',
              isStale && 'text-ink-muted',
            )}
          >
            {hourLabel(cell.hour)}
            {text && !isCompact && (
              <span
                aria-hidden
                className={cn(
                  'text-[12px] leading-3.5 font-semibold',
                  cell.overlap && !isSelected && 'text-danger',
                  !cell.overlap && 'text-ink-sub',
                )}
              >
                {text.shown}
              </span>
            )}
          </button>
        );
      })}
    </fieldset>
  );
}

/** 칸 아래 작은 글자와 읽기 프로그램이 읽는 말 */
function textOf(cell: ApprovalCell): { shown: string; spoken: string } | null {
  if (cell.state === 'past') return { shown: '지난 시간', spoken: '지난 시간' };
  if (cell.overlap && cell.state === 'taken') {
    const status = ADMIN_STATUS_LABEL[cell.booking.status];
    const what = cell.role === 'cleanup' ? '정리 시간' : '선택됨';
    return { shown: '겹침', spoken: `${what}, ${status} 예약과 겹침` };
  }
  if (cell.role === 'cleanup') return { shown: '정리 시간', spoken: '정리 시간' };
  if (cell.state === 'taken') {
    const status = ADMIN_STATUS_LABEL[cell.booking.status];
    return { shown: status, spoken: `이미 있음, ${status}` };
  }
  return null;
}
