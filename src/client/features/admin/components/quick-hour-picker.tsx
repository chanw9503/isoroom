import { useId, useState } from 'react';

import { nextRange } from '@client/shared/lib/hour-range';

import type { QuickDraft } from '../stores/quick-booking-store';
import { pickedHourCells, type BoardCell } from '../utils/board';
import type { ApprovalCell } from '../utils/inquiry';
import { ApprovalHourGrid } from './approval-hour-grid';

export type QuickHourPickerProps = {
  draft: QuickDraft;
  /** 고른 방의 그날 칸 (아직 못 불러왔으면 undefined) */
  cells: readonly BoardCell[] | undefined;
  /** 다른 날짜의 칸을 잠시 보여주는 중 */
  isStale: boolean;
  onChange: (next: Partial<QuickDraft>) => void;
};

/**
 * 예약 넣기 창의 시간칸. 처음 누름은 시작, 다음 누름은 끝 ("시작 칸, 끝 칸 순서로").
 * 다시 시작 칸부터 고르게 하려면 바깥에서 새로 그린다 (폰: 줄을 펼칠 때, PC: 날짜·방이 바뀔 때 key).
 */
export function QuickHourPicker({ draft, cells, isStale, onChange }: QuickHourPickerProps) {
  const hintId = useId();
  const [isAwaitingStart, setIsAwaitingStart] = useState(true);
  /** 시간칸을 누른 결과 안내 (사이에 찬 칸이 있어 다시 골랐을 때) */
  const [hourNote, setHourNote] = useState<string | null>(null);
  const hourCells = cells ? pickedHourCells(cells, draft) : [];

  function handleHourTap(cell: ApprovalCell) {
    if (cell.state !== 'free') return;
    const single = { from: cell.hour, to: cell.hour + 1 };
    if (isAwaitingStart) {
      onChange(single);
      setIsAwaitingStart(false);
      setHourNote(null);
      return;
    }
    const open = new Set(hourCells.filter((c) => c.state === 'free').map((c) => c.hour));
    const result = nextRange(draft, cell.hour, open);
    if (result.blocked || !result.range) {
      // 사이에 찬 칸이 있으면 누른 칸부터 다시 시작한다
      onChange(single);
      setHourNote(result.blocked ? '사이에 찬 시간이 있어 누른 칸부터 다시 골랐어요' : null);
      return;
    }
    onChange(result.range);
    setIsAwaitingStart(true);
    setHourNote(null);
  }

  return (
    <>
      <ApprovalHourGrid
        cells={hourCells}
        isStale={isStale}
        isCompact
        describedBy={hintId}
        onTap={handleHourTap}
      />
      <div className="mt-2 flex items-center justify-between gap-3 text-caption text-ink-muted">
        <p id={hintId} aria-live="polite">
          {hourNote ?? (isAwaitingStart ? '시작 칸을 눌러요' : '끝 칸을 눌러요')}
        </p>
        <span className="flex shrink-0 items-center gap-1">
          <span
            aria-hidden
            className="size-3 rounded-[3px] bg-[repeating-linear-gradient(135deg,var(--color-rule)_0_2px,var(--color-surface)_2px_5px)]"
          />
          예약 있음
        </span>
      </div>
    </>
  );
}
