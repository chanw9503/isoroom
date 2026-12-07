import { Dialog } from '@base-ui/react/dialog';
import { Calendar, ChevronDown, ChevronLeft } from 'lucide-react';
import { useState } from 'react';

import type { KstDate } from '@shared/time/kst';

import { DateCalendar } from '@client/shared/components/date-calendar';
import { useClock } from '@client/shared/hooks/use-clock';
import { cn } from '@client/shared/lib/cn';
import { dateLabel, hourLabel } from '@client/shared/lib/kst-format';

import { useFloorView } from '../hooks/use-floor-view';
import type { When } from '../types';
import { isHourFull } from '../utils/room-status';
import { bookableDates, isHourPast, OPEN_HOURS } from '@client/shared/lib/booking-window';
import { HourChips } from './hour-chips';
import { WeekStrip } from '@client/shared/components/week-strip';

export type WhenSheetProps = {
  when: When;
  onChange: (when: When) => void;
  /** PC는 버튼 아래 작은 창, 폰은 아래에서 올라오는 창 */
  isDesktop: boolean;
};

/** "12월 6일 (일) · 19:00" 버튼과, 누르면 열리는 "언제 연습할까요?" 창 */
export function WhenSheet({ when, onChange, isDesktop }: WhenSheetProps) {
  const [isOpen, setIsOpen] = useState(false);
  const summary = `${dateLabel(when.date)} · ${hourLabel(when.hour)}`;

  function handleSelect(next: When) {
    setIsOpen(false);
    onChange(next);
  }

  return (
    <Dialog.Root open={isOpen} onOpenChange={setIsOpen}>
      <Dialog.Trigger
        aria-label={`${summary}, 날짜와 시간 바꾸기`}
        className="flex h-control w-full items-center gap-2 rounded-lg border border-control-border bg-card px-4 text-left text-section font-semibold lg:w-auto"
      >
        <Calendar aria-hidden className="size-4.5 shrink-0" />
        <span className="flex-1">{summary}</span>
        <ChevronDown aria-hidden className="size-4.5 shrink-0 text-ink-muted" />
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Backdrop className="fixed inset-0 z-(--z-sheet) bg-ink/30" />
        <Dialog.Popup
          className={cn(
            'fixed z-(--z-sheet) flex max-h-[90dvh] flex-col overflow-y-auto bg-card px-5 pt-3 pb-6',
            isDesktop
              ? 'top-1/2 left-1/2 w-[420px] -translate-x-1/2 -translate-y-1/2 rounded-2xl shadow-pop'
              : 'inset-x-0 bottom-0 rounded-t-2xl shadow-sheet',
          )}
        >
          {!isDesktop && (
            <span aria-hidden className="mx-auto mb-3 h-1 w-10 rounded-full bg-rule" />
          )}
          <WhenSheetBody when={when} onSelect={handleSelect} />
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

/** 창 안쪽. 창이 열릴 때마다 새로 그려져 지금 고른 날짜에서 시작한다. */
function WhenSheetBody({ when, onSelect }: { when: When; onSelect: (when: When) => void }) {
  const clock = useClock();
  const dates = bookableDates(clock);
  const [draftDate, setDraftDate] = useState<KstDate>(when.date);
  const [view, setView] = useState<'week' | 'calendar'>('week');
  const draft = useFloorView(draftDate);
  // 다른 날을 불러오는 동안에는 이전 날의 "마감"을 믿지 않고 모두 막는다
  const isDraftLoading = !draft.data || draft.isPlaceholderData;

  const chips = OPEN_HOURS.map((hour) => ({
    hour,
    isPast: isHourPast(clock, { date: draftDate, hour }),
    isFull:
      draft.data && !isDraftLoading ? isHourFull(draft.data.rooms, draft.data.day, hour) : false,
  }));

  function handleCalendarSelect(date: KstDate) {
    setDraftDate(date);
    setView('week');
  }

  return (
    <>
      <div className="flex items-center justify-between gap-2">
        <Dialog.Title className="text-page-title font-bold">언제 연습할까요?</Dialog.Title>
        {view === 'week' && (
          <button
            type="button"
            onClick={() => setView('calendar')}
            className="flex h-touch-min items-center gap-1 text-small font-semibold text-ink-sub"
          >
            <Calendar aria-hidden className="size-4" />
            달력으로 보기
          </button>
        )}
      </div>

      {view === 'calendar' ? (
        <>
          <button
            type="button"
            onClick={() => setView('week')}
            className="-ml-2 flex h-touch-min items-center gap-1 self-start text-small text-ink-sub"
          >
            <ChevronLeft aria-hidden className="size-4" />
            날짜 줄로 돌아가기
          </button>
          <DateCalendar selectable={dates} selected={draftDate} onSelect={handleCalendarSelect} />
        </>
      ) : (
        <>
          <Dialog.Description className="text-small text-ink-sub">
            날짜와 시작 시간을 고르면 지도에서 빈 방이 보여요.
          </Dialog.Description>
          <div className="-mx-2 mt-3 border-b border-rule pb-3">
            <WeekStrip dates={dates} selected={draftDate} onSelect={setDraftDate} />
          </div>
          <p className="mt-4 mb-2 text-caption font-semibold text-ink-muted">시작 시간</p>
          <HourChips
            chips={chips}
            selected={draftDate === when.date ? when.hour : undefined}
            isLoading={isDraftLoading}
            onSelect={(hour) => onSelect({ date: draftDate, hour })}
          />
          <p className="mt-3 text-caption text-ink-muted">
            흐린 시간은 이미 지났거나 빈 방이 없어요.
          </p>
        </>
      )}
    </>
  );
}
