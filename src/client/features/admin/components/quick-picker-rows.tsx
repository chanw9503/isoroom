import { useId, useState, type Ref } from 'react';

import { addDays, type KstDate } from '@shared/time/kst';

import { DateCalendar } from '@client/shared/components/date-calendar';
import { nextRange } from '@client/shared/lib/hour-range';
import { dateLabel } from '@client/shared/lib/kst-format';

import type { QuickDraft } from '../stores/quick-booking-store';
import { pickedHourCells, type BoardCell } from '../utils/board';
import type { ApprovalCell } from '../utils/inquiry';
import { hourRangeLabel, QUICK_WINDOW_DAYS } from '../utils/quick';
import { ApprovalHourGrid } from './approval-hour-grid';
import { ChoiceChips } from './choice-chips';
import { QuickFieldRow } from './quick-field-row';

/** 예약 넣기 창에서 펼칠 수 있는 날짜·시간·방 줄 */
export type QuickPickerRow = 'date' | 'time' | 'room';

export type QuickPickerRowsProps = {
  draft: QuickDraft;
  room: { id: string; name: string };
  rooms: readonly { id: string; name: string }[];
  /** 고른 방의 그날 칸 (아직 못 불러왔으면 undefined) */
  cells: readonly BoardCell[] | undefined;
  /** 다른 날짜의 칸을 잠시 보여주는 중 */
  isStale: boolean;
  /** 고를 수 있는 첫날 (여기서부터 QUICK_WINDOW_DAYS일) */
  firstDate: KstDate;
  /** 이 묶음에서 펼친 줄 (없거나 다른 줄이 펼쳐졌으면 null) */
  openRow: QuickPickerRow | null;
  onToggle: (row: QuickPickerRow) => void;
  /** 펼친 칸에서 고른 뒤: 접고 그 줄로 초점을 돌린다 */
  onPicked: (row: QuickPickerRow) => void;
  rowRef: (row: QuickPickerRow) => (el: HTMLButtonElement | null) => void;
  onChange: (next: Partial<QuickDraft>) => void;
  /**
   * rows: 줄을 눌러 하나씩 펼친다 (폰).
   * panel: 달력 | 방·시간칸을 나란히 늘 펼쳐 둔다 (PC, 시안 L6). 줄·펼침 관련 props는 쓰지 않는다.
   */
  layout?: 'rows' | 'panel';
  /** panel일 때 그 판 (펼친 뒤 초점을 옮길 때) */
  panelRef?: Ref<HTMLDivElement>;
};

/**
 * 날짜·시간·방 고르기. 폰은 줄 묶음(줄을 누르면 그 자리에서 펼쳐진다),
 * PC는 달력과 방·시간칸을 나란히 펼친 판. 시작 칸·끝 칸 누르기 규칙은 둘이 같다.
 */
export function QuickPickerRows({
  draft,
  room,
  rooms,
  cells,
  isStale,
  firstDate,
  openRow,
  onToggle,
  onPicked,
  rowRef,
  onChange,
  layout = 'rows',
  panelRef,
}: QuickPickerRowsProps) {
  const id = useId();
  /** 시간칸을 펼친 뒤 첫 누름은 시작, 다음 누름은 끝 ("시작 칸, 끝 칸 순서로") */
  const [isAwaitingStart, setIsAwaitingStart] = useState(true);
  /** 시간칸을 누른 결과 안내 (사이에 찬 칸이 있어 다시 골랐을 때) */
  const [hourNote, setHourNote] = useState<string | null>(null);
  const hourCells = cells ? pickedHourCells(cells, draft) : [];

  function toggle(row: QuickPickerRow) {
    if (row === 'time' && openRow !== 'time') {
      setIsAwaitingStart(true);
      setHourNote(null);
    }
    onToggle(row);
  }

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

  const selectableDates = Array.from({ length: QUICK_WINDOW_DAYS }, (_, i) =>
    addDays(firstDate, i),
  );
  const hourPicker = (
    <>
      <ApprovalHourGrid
        cells={hourCells}
        isStale={isStale}
        isCompact
        describedBy={`${id}-time-hint`}
        onTap={handleHourTap}
      />
      <div className="mt-2 flex items-center justify-between gap-3 text-caption text-ink-muted">
        <p id={`${id}-time-hint`} aria-live="polite">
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

  /** 날짜나 방을 바꾸면 시간칸은 다시 시작 칸부터 */
  function changeDay(next: Partial<QuickDraft>) {
    onChange(next);
    setIsAwaitingStart(true);
    setHourNote(null);
  }

  if (layout === 'panel') {
    return (
      <div
        ref={panelRef}
        data-quick-panel
        className="grid grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)] border-t border-rule"
      >
        <div className="border-r border-rule px-4 py-3">
          <DateCalendar
            selectable={selectableDates}
            isPaged
            selected={draft.date}
            onSelect={(next: KstDate) => changeDay({ date: next })}
          />
        </div>
        <div className="flex flex-col gap-3 px-4 py-3">
          <ChoiceChips
            label="방"
            isLabelHidden
            value={room.id}
            onChange={(roomId) => changeDay({ roomId })}
            options={rooms.map((r) => ({ value: r.id, label: r.name }))}
          />
          <div>{hourPicker}</div>
        </div>
      </div>
    );
  }

  return (
    <div className="border-t border-rule">
      <QuickFieldRow
        label="날짜"
        value={dateLabel(draft.date)}
        isOpen={openRow === 'date'}
        controls={`${id}-date`}
        onToggle={() => toggle('date')}
        ref={rowRef('date')}
      />
      {openRow === 'date' && (
        <div id={`${id}-date`} className="border-b border-rule px-4 py-2">
          <DateCalendar
            selectable={selectableDates}
            selected={draft.date}
            onSelect={(next: KstDate) => {
              onChange({ date: next });
              onPicked('date');
            }}
          />
        </div>
      )}
      <QuickFieldRow
        label="시간"
        value={hourRangeLabel(draft.from, draft.to)}
        isOpen={openRow === 'time'}
        controls={`${id}-time`}
        onToggle={() => toggle('time')}
        ref={rowRef('time')}
      />
      {openRow === 'time' && (
        <div id={`${id}-time`} className="border-b border-rule px-4 py-3">
          {hourPicker}
        </div>
      )}
      <QuickFieldRow
        label="방"
        value={room.name}
        isOpen={openRow === 'room'}
        controls={`${id}-room`}
        onToggle={() => toggle('room')}
        ref={rowRef('room')}
      />
      {openRow === 'room' && (
        <div id={`${id}-room`} className="border-b border-rule px-4 py-3">
          <ChoiceChips
            label="방"
            isLabelHidden
            value={room.id}
            onChange={(roomId) => {
              onChange({ roomId });
              onPicked('room');
            }}
            options={rooms.map((r) => ({ value: r.id, label: r.name }))}
          />
        </div>
      )}
    </div>
  );
}
