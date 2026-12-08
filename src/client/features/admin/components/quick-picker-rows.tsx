import { useId } from 'react';

import type { KstDate } from '@shared/time/kst';

import { DateCalendar } from '@client/shared/components/date-calendar';
import { dateLabel } from '@client/shared/lib/kst-format';

import type { QuickDraft } from '../stores/quick-booking-store';
import type { BoardCell } from '../utils/board';
import { hourRangeLabel, quickSelectableDates } from '../utils/quick';
import { ChoiceChips } from './choice-chips';
import { QuickFieldRow } from './quick-field-row';
import { QuickHourPicker } from './quick-hour-picker';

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
};

/** 날짜·시간·방 줄 묶음 (폰). 줄을 누르면 그 자리에서 달력·시간칸·방 고르기가 펼쳐진다. PC는 QuickPickerPanel */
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
}: QuickPickerRowsProps) {
  const id = useId();
  return (
    <div className="border-t border-rule">
      <QuickFieldRow
        label="날짜"
        value={dateLabel(draft.date)}
        isOpen={openRow === 'date'}
        controls={`${id}-date`}
        onToggle={() => onToggle('date')}
        ref={rowRef('date')}
      />
      {openRow === 'date' && (
        <div id={`${id}-date`} className="border-b border-rule px-4 py-2">
          <DateCalendar
            selectable={quickSelectableDates(firstDate)}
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
        onToggle={() => onToggle('time')}
        ref={rowRef('time')}
      />
      {openRow === 'time' && (
        <div id={`${id}-time`} className="border-b border-rule px-4 py-3">
          {/* 펼칠 때마다 새로 그려져 시작 칸부터 고른다 */}
          <QuickHourPicker draft={draft} cells={cells} isStale={isStale} onChange={onChange} />
        </div>
      )}
      <QuickFieldRow
        label="방"
        value={room.name}
        isOpen={openRow === 'room'}
        controls={`${id}-room`}
        onToggle={() => onToggle('room')}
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
