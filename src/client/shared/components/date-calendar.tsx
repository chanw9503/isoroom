import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useState } from 'react';

import { addDays, weekdayOf, type KstDate } from '@shared/time/kst';

import { cn } from '@client/shared/lib/cn';
import { dateSpokenLabel, WEEKDAY_SHORT } from '@client/shared/lib/kst-format';

export type DateCalendarProps = {
  /** 고를 수 있는 날짜 (오름차순). 이 날짜들이 걸친 달을 모두 그린다 */
  selectable: readonly KstDate[];
  selected: KstDate;
  onSelect: (date: KstDate) => void;
  /** 한 달씩 보이고 이전·다음 달 버튼으로 넘긴다 (자리가 좁은 PC 예약 넣기 창). 기본은 모든 달을 쌓는다 */
  isPaged?: boolean;
};

/** 달력. 고를 수 없는 날은 흐리고 누를 수 없다. */
export function DateCalendar({ selectable, selected, onSelect, isPaged }: DateCalendarProps) {
  const months = monthsOf(selectable);
  const [shownMonth, setShownMonth] = useState(`${selected.slice(0, 7)}-01`);
  if (isPaged) {
    const index = Math.max(0, months.indexOf(shownMonth));
    const firstDay = months[index] ?? shownMonth;
    const step = (by: number) => {
      const next = months[index + by];
      if (next) setShownMonth(next);
    };
    return (
      <div className="relative">
        <div className="absolute -top-2 right-0 flex">
          <button
            type="button"
            aria-label="이전 달"
            disabled={index === 0}
            onClick={() => step(-1)}
            className="flex size-touch-min items-center justify-center rounded-md text-ink-sub hover:bg-surface focus-visible:outline-2 focus-visible:outline-ink disabled:text-rule disabled:hover:bg-transparent"
          >
            <ChevronLeft aria-hidden className="size-5" />
          </button>
          <button
            type="button"
            aria-label="다음 달"
            disabled={index >= months.length - 1}
            onClick={() => step(1)}
            className="flex size-touch-min items-center justify-center rounded-md text-ink-sub hover:bg-surface focus-visible:outline-2 focus-visible:outline-ink disabled:text-rule disabled:hover:bg-transparent"
          >
            <ChevronRight aria-hidden className="size-5" />
          </button>
        </div>
        <MonthGrid
          key={firstDay}
          firstDay={firstDay}
          selectable={selectable}
          selected={selected}
          onSelect={onSelect}
        />
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-6">
      {months.map((firstDay) => (
        <MonthGrid
          key={firstDay}
          firstDay={firstDay}
          selectable={selectable}
          selected={selected}
          onSelect={onSelect}
        />
      ))}
    </div>
  );
}

function MonthGrid({
  firstDay,
  selectable,
  selected,
  onSelect,
}: DateCalendarProps & { firstDay: KstDate }) {
  const [year, month] = firstDay.split('-').map(Number);
  const days = daysOfMonth(firstDay);
  const leadingBlanks = weekdayOf(firstDay);

  return (
    <section aria-label={`${year}년 ${month}월`}>
      <h3 className="mb-2 text-section font-semibold">
        {year}년 {month}월
      </h3>
      <div className="grid grid-cols-7 text-center">
        {WEEKDAY_SHORT.map((w) => (
          <span key={w} aria-hidden className="pb-1 text-caption text-ink-muted">
            {w}
          </span>
        ))}
        {Array.from({ length: leadingBlanks }, (_, i) => (
          <span key={`blank-${i}`} />
        ))}
        {days.map((date) => {
          const isSelectable = selectable.includes(date);
          const isSelected = date === selected;
          return (
            <button
              key={date}
              type="button"
              aria-label={dateSpokenLabel(date)}
              aria-pressed={isSelected}
              disabled={!isSelectable}
              onClick={() => onSelect(date)}
              className="flex h-touch-min items-center justify-center disabled:text-rule"
            >
              <span
                className={cn(
                  'flex size-day items-center justify-center rounded-full text-body font-medium',
                  isSelected && 'bg-ink text-on-ink',
                )}
              >
                {Number(date.slice(8))}
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
}

/** 날짜들이 걸친 달의 1일 목록 */
function monthsOf(dates: readonly KstDate[]): KstDate[] {
  const firsts = dates.map((d) => `${d.slice(0, 7)}-01`);
  return [...new Set(firsts)];
}

function daysOfMonth(firstDay: KstDate): KstDate[] {
  const days: KstDate[] = [];
  for (let d = firstDay; d.slice(0, 7) === firstDay.slice(0, 7); d = addDays(d, 1)) days.push(d);
  return days;
}
