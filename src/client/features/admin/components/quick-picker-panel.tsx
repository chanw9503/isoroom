import type { Ref } from 'react';

import type { KstDate } from '@shared/time/kst';

import { DateCalendar } from '@client/shared/components/date-calendar';

import type { QuickDraft } from '../stores/quick-booking-store';
import type { BoardCell } from '../utils/board';
import { quickSelectableDates } from '../utils/quick';
import { ChoiceChips } from './choice-chips';
import { QuickHourPicker } from './quick-hour-picker';

export type QuickPickerPanelProps = {
  draft: QuickDraft;
  room: { id: string; name: string };
  rooms: readonly { id: string; name: string }[];
  /** 고른 방의 그날 칸 (아직 못 불러왔으면 undefined) */
  cells: readonly BoardCell[] | undefined;
  isStale: boolean;
  /** 고를 수 있는 첫날 */
  firstDate: KstDate;
  onChange: (next: Partial<QuickDraft>) => void;
  /** "바꾸기"로 펼친 뒤 초점을 옮길 때 */
  ref?: Ref<HTMLDivElement>;
};

/**
 * PC 예약 넣기 창의 날짜·시간·방 고르기 (시안 L6). 달력 | 방·시간칸을 나란히 늘 펼쳐 둔다.
 * 폰은 줄을 눌러 펼치는 QuickPickerRows를 쓴다.
 */
export function QuickPickerPanel({
  draft,
  room,
  rooms,
  cells,
  isStale,
  firstDate,
  onChange,
  ref,
}: QuickPickerPanelProps) {
  return (
    <div
      ref={ref}
      tabIndex={-1}
      data-quick-panel
      className="grid grid-cols-2 border-t border-rule outline-none"
    >
      <div className="border-r border-rule px-3 py-3">
        <DateCalendar
          isPaged
          selectable={quickSelectableDates(firstDate)}
          selected={draft.date}
          onSelect={(date) => onChange({ date })}
        />
      </div>
      <div className="flex flex-col gap-3 px-4 py-3">
        <ChoiceChips
          label="방"
          isLabelHidden
          value={room.id}
          onChange={(roomId) => onChange({ roomId })}
          options={rooms.map((r) => ({ value: r.id, label: r.name }))}
        />
        {/* 날짜·방이 바뀌면 시간칸은 다시 시작 칸부터 */}
        <div>
          <QuickHourPicker
            key={`${draft.date}-${draft.roomId}`}
            draft={draft}
            cells={cells}
            isStale={isStale}
            onChange={onChange}
          />
        </div>
      </div>
    </div>
  );
}
