import { ChevronRight } from 'lucide-react';

import type { AdminBooking } from '@shared/schemas/admin';
import { weekdayOf, type KstDate } from '@shared/time/kst';

import { cn } from '@client/shared/lib/cn';
import { dateLabel, WEEKDAY_SHORT } from '@client/shared/lib/kst-format';

import type { BoardRoom } from '../utils/board';
import { weekDates, weekDaySummary } from '../utils/week';

export type AdminWeekListProps = {
  rooms: readonly BoardRoom[];
  /** 보는 날. 이날부터 7일 */
  start: KstDate;
  today: KstDate;
  bookings: readonly AdminBooking[];
  /** 앞 주 데이터를 잠깐 보여 주는 중이면 누를 수 없다 (data-fetching.md) */
  isStale: boolean;
  /** 줄을 누르면 그날 하루 판으로 */
  onOpenDay: (date: KstDate) => void;
};

/**
 * 폰 주 보기 (시안 R4): 하루 한 줄. 옆으로 밀지 않고 한 주가 한 화면에 보인다.
 * 줄마다 "N건 · N시간", 입금 대기 수, 방별 건수. PC는 방 × 7일 표(`AdminWeekBoard`).
 */
export function AdminWeekList({
  rooms,
  start,
  today,
  bookings,
  isStale,
  onOpenDay,
}: AdminWeekListProps) {
  const days = weekDates(start).map((date) => ({
    date,
    summary: weekDaySummary(bookings, rooms, date),
  }));
  const total = days.reduce((sum, day) => sum + day.summary.count, 0);
  const pending = days.reduce((sum, day) => sum + day.summary.pending, 0);

  return (
    <div>
      {/* 날짜 줄이 기간을 알리므로 "이번 주" 없이 (보는 날부터 7일이라 다음 주로 넘기면 틀린 말이 된다) */}
      <p className={cn('pb-2 text-small', isStale ? 'text-ink-muted' : 'text-ink-sub')}>
        예약 <b className="font-bold text-ink">{total}</b>건
        {pending > 0 && (
          <>
            {' · '}입금 대기 <b className="font-bold text-status-held-ink">{pending}</b>
          </>
        )}
      </p>
      <ul
        aria-label={`주간 예약, ${dateLabel(start)}부터 7일`}
        aria-busy={isStale || undefined}
        className="-mx-4 border-t border-rule"
      >
        {days.map(({ date, summary }) => {
          const isToday = date === today;
          const main =
            summary.count === 0 ? '예약 없음' : `${summary.count}건 · ${summary.hours}시간`;
          const held = summary.pending > 0 ? `대기 ${summary.pending}` : null;
          const roomCounts = summary.byRoom.map((r) => `${r.name} ${r.count}건`).join(' · ');
          // 읽기 이름은 무엇을 기다리는지까지 ("대기 1"만으로는 귀로 알기 어렵다)
          const heldSpoken = summary.pending > 0 ? `입금 대기 ${summary.pending}건` : null;
          return (
            <li key={date} className="border-b border-rule">
              <button
                type="button"
                disabled={isStale}
                aria-current={isToday ? 'date' : undefined}
                aria-label={`${dateLabel(date)} ${[main, heldSpoken, roomCounts].filter(Boolean).join(' · ')}`}
                onClick={() => onOpenDay(date)}
                className="flex min-h-19 w-full items-center gap-3.5 px-4 py-3 text-left focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ink disabled:cursor-progress"
              >
                <span
                  aria-hidden
                  className={cn(
                    'flex size-11 shrink-0 flex-col items-center justify-center rounded-lg border leading-none',
                    isToday ? 'border-ink bg-ink text-on-ink' : 'border-rule text-ink',
                  )}
                >
                  <span className={cn('text-caption', !isToday && 'text-ink-muted')}>
                    {WEEKDAY_SHORT[weekdayOf(date)]}
                  </span>
                  <span className="mt-1 text-body font-bold tabular-nums">
                    {Number(date.slice(8))}
                  </span>
                </span>
                <span aria-hidden className="min-w-0 flex-1">
                  <span className="flex items-center gap-1.5">
                    <span
                      className={cn(
                        'text-body font-bold',
                        summary.count === 0 && 'font-semibold text-ink-muted',
                      )}
                    >
                      {main}
                    </span>
                    {held && (
                      <span className="rounded-sm bg-status-held-bg px-1.5 py-0.5 text-caption font-semibold text-status-held-ink">
                        {held}
                      </span>
                    )}
                  </span>
                  {roomCounts && (
                    <span className="mt-1 block truncate text-small text-ink-sub">
                      {roomCounts}
                    </span>
                  )}
                </span>
                <ChevronRight aria-hidden className="size-4.5 shrink-0 text-ink-muted" />
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
