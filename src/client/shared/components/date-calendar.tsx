import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useRef, useState } from 'react';
import { flushSync } from 'react-dom';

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
  const selectedMonth = `${selected.slice(0, 7)}-01`;
  const [shownMonth, setShownMonth] = useState(selectedMonth);
  // 고른 날이 바깥에서 다른 달로 바뀌면 그 달을 보여 준다 (그리는 중에 맞춘다)
  const [lastSelectedMonth, setLastSelectedMonth] = useState(selectedMonth);
  if (selectedMonth !== lastSelectedMonth) {
    setLastSelectedMonth(selectedMonth);
    setShownMonth(selectedMonth);
  }
  const prevRef = useRef<HTMLButtonElement>(null);
  const nextRef = useRef<HTMLButtonElement>(null);
  if (isPaged) {
    const index = Math.max(0, months.indexOf(shownMonth));
    const firstDay = months[index] ?? shownMonth;
    const [year, month] = firstDay.split('-').map(Number);
    const step = (by: number) => {
      const next = months[index + by];
      if (!next) return;
      flushSync(() => setShownMonth(next));
      // 끝 달에 닿아 누른 버튼이 꺼지면 초점이 사라지지 않게 반대쪽 버튼으로 옮긴다
      const isEdge = by > 0 ? index + by >= months.length - 1 : index + by === 0;
      if (isEdge) (by > 0 ? prevRef : nextRef).current?.focus();
    };
    return (
      <div className="relative">
        {/* 넘긴 달을 읽어 준다 (처음 그릴 때는 읽지 않는다) */}
        <p aria-live="polite" className="sr-only">
          {year}년 {month}월
        </p>
        <div className="absolute -top-2 right-0 flex">
          <button
            ref={prevRef}
            type="button"
            aria-label="이전 달"
            disabled={index === 0}
            onClick={() => step(-1)}
            className="flex size-touch-min items-center justify-center rounded-md text-ink-sub hover:bg-surface focus-visible:outline-2 focus-visible:outline-ink disabled:text-rule disabled:hover:bg-transparent"
          >
            <ChevronLeft aria-hidden className="size-5" />
          </button>
          <button
            ref={nextRef}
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
              data-selected-date={isSelected || undefined}
              disabled={!isSelectable}
              onClick={() => onSelect(date)}
              className="flex h-touch-min items-center justify-center rounded-md focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ink disabled:text-rule"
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
