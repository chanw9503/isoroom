import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useState } from 'react';

import { weekdayOf, type KstDate } from '@shared/time/kst';

import { cn } from '@client/shared/lib/cn';
import { dateSpokenLabel, WEEKDAY_SHORT } from '@client/shared/lib/kst-format';

const DAYS_PER_WEEK = 7;

export type WeekStripProps = {
  /** 고를 수 있는 날짜 (오늘부터 14일) */
  dates: readonly KstDate[];
  selected: KstDate;
  onSelect: (date: KstDate) => void;
  /** "오늘" 표시를 붙일 날짜. 없으면 첫 날짜 (손님 화면은 오늘부터 시작) */
  today?: KstDate;
};

/** 일주일씩 보이는 날짜 줄. 이전·다음 주로 넘긴다. */
export function WeekStrip({ dates, selected, onSelect, today = dates[0] }: WeekStripProps) {
  const weekCount = Math.ceil(dates.length / DAYS_PER_WEEK);
  const [week, setWeek] = useState(() =>
    Math.max(0, Math.floor(dates.indexOf(selected) / DAYS_PER_WEEK)),
  );
  const visible = dates.slice(week * DAYS_PER_WEEK, (week + 1) * DAYS_PER_WEEK);

  return (
    <div className="flex items-center">
      <button
        type="button"
        aria-label="이전 주"
        disabled={week === 0}
        onClick={() => setWeek(week - 1)}
        className="flex h-touch-min w-touch-min shrink-0 items-center justify-center text-ink-sub disabled:text-rule"
      >
        <ChevronLeft aria-hidden className="size-4" />
      </button>
      <div className="grid min-w-0 flex-1 grid-cols-7">
        {visible.map((date) => {
          const weekday = weekdayOf(date);
          const isSelected = date === selected;
          return (
            <button
              key={date}
              type="button"
              aria-label={dateSpokenLabel(date)}
              aria-pressed={isSelected}
              onClick={() => onSelect(date)}
              className="flex flex-col items-center gap-1 rounded-md py-1 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
            >
              <span
                aria-hidden
                className={cn('text-caption', weekday === 0 ? 'text-danger' : 'text-ink-muted')}
              >
                {WEEKDAY_SHORT[weekday]}
              </span>
              <span
                aria-hidden
                className={cn(
                  'flex size-day items-center justify-center rounded-full text-section font-semibold',
                  isSelected && 'bg-ink text-on-ink',
                )}
              >
                {Number(date.slice(8))}
              </span>
              <span aria-hidden className="h-3 text-[10px] leading-3 font-semibold text-ink-sub">
                {date === today ? '오늘' : ''}
              </span>
            </button>
          );
        })}
      </div>
      <button
        type="button"
        aria-label="다음 주"
        disabled={week >= weekCount - 1}
        onClick={() => setWeek(week + 1)}
        className="flex h-touch-min w-touch-min shrink-0 items-center justify-center text-ink-sub disabled:text-rule"
      >
        <ChevronRight aria-hidden className="size-4" />
      </button>
    </div>
  );
}
