import { useRef } from 'react';

import type { AdminBooking } from '@shared/schemas/admin';
import { weekdayOf, type KstDate } from '@shared/time/kst';

import { useHasMoreRight } from '@client/hooks/use-has-more-right';
import { cn } from '@client/lib/cn';
import { dateLabel, WEEKDAY_SHORT } from '@client/lib/kst-format';

import type { BoardRoom } from '../utils/board';
import { weekCell, weekCellLabel, weekCellParts, weekDates, type WeekHour } from '../utils/week';

const HOUR_STYLE: Record<WeekHour, string> = {
  busy: 'bg-control-border',
  // 입금 대기는 색만이 아니라 빗금과 글자("대기 N")로도 알린다
  held: 'bg-[repeating-linear-gradient(135deg,var(--color-status-held-ink)_0_2px,var(--color-status-held-edge)_2px_4px)]',
  free: 'bg-rule',
};
/** 문의로 받는 방의 빈 시간: 하루 판처럼 옅은 빗금 */
const INQUIRY_FREE =
  'bg-[repeating-linear-gradient(135deg,var(--color-rule)_0_2px,var(--color-paper)_2px_4px)]';

export type AdminWeekBoardProps = {
  rooms: readonly BoardRoom[];
  /** 보는 날. 이날부터 7일 */
  start: KstDate;
  today: KstDate;
  bookings: readonly AdminBooking[];
  /** 앞 주 데이터를 잠깐 보여 주는 중이면 칸을 누를 수 없다 (data-fetching.md) */
  isStale: boolean;
  /** 칸을 누르면 그날 하루 판으로 */
  onOpenDay: (date: KstDate) => void;
};

/** 주 보기: 방 × 7일. 칸마다 영업시간 띠와 "N건 · N시간 · 대기 N" (ADR 33) */
export function AdminWeekBoard({
  rooms,
  start,
  today,
  bookings,
  isStale,
  onOpenDay,
}: AdminWeekBoardProps) {
  const dates = weekDates(start);
  const scrollRef = useRef<HTMLDivElement>(null);
  const { hasMoreRight, update } = useHasMoreRight(scrollRef);

  return (
    <div className="relative">
      <div
        ref={scrollRef}
        onScroll={update}
        className="overflow-x-auto overscroll-x-contain rounded-xl border border-rule"
      >
        <table
          aria-label={`주간 예약, ${dateLabel(start)}부터 7일`}
          aria-busy={isStale || undefined}
          className="w-full min-w-max table-fixed border-collapse lg:min-w-0"
        >
          <thead>
            <tr className="border-b border-rule">
              <th
                scope="col"
                className="sticky left-0 z-1 w-18 bg-paper shadow-[1px_0_0_var(--color-rule)] lg:w-37"
              >
                <span className="sr-only">방</span>
              </th>
              {dates.map((date) => {
                const isToday = date === today;
                return (
                  <th
                    key={date}
                    scope="col"
                    aria-label={`${isToday ? '오늘 ' : ''}${dateLabel(date)}`}
                    className={cn(
                      'w-21 px-2 py-2 text-left text-caption font-medium lg:w-auto lg:px-3 lg:text-small',
                      isToday ? 'bg-surface/60 font-bold text-ink' : 'text-ink-muted',
                    )}
                  >
                    {isToday && <span className="hidden lg:inline">오늘 </span>}
                    {Number(date.slice(8))} ({WEEKDAY_SHORT[weekdayOf(date)]})
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {rooms.map((room) => {
              const isInquiry = room.bookingMode === 'inquiry';
              return (
                <tr key={room.id} className="border-b border-rule last:border-b-0">
                  <th
                    scope="row"
                    className="sticky left-0 z-1 bg-paper px-2.5 text-left text-small font-bold shadow-[1px_0_0_var(--color-rule)] lg:px-3.5 lg:text-sub"
                  >
                    {room.name}
                  </th>
                  {dates.map((date) => {
                    const cell = weekCell(bookings, room.id, date);
                    const { main, held } = weekCellParts(cell, { isInquiry });
                    return (
                      <td
                        key={date}
                        className={cn(
                          'h-15 border-l border-rule p-0 lg:h-16',
                          date === today && 'bg-surface/60',
                        )}
                      >
                        <button
                          type="button"
                          disabled={isStale}
                          aria-label={`${room.name} ${dateLabel(date)} ${weekCellLabel(cell, { isInquiry })}`}
                          onClick={() => onOpenDay(date)}
                          className="flex size-full flex-col justify-center gap-1 px-2 text-left hover:bg-surface focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ink disabled:cursor-progress lg:px-3"
                        >
                          <span
                            aria-hidden
                            className="grid h-2.5 grid-cols-12 gap-px lg:h-3 lg:gap-0.5"
                          >
                            {cell.strip.map((hour, index) => (
                              <i
                                key={index}
                                className={cn(
                                  'rounded-[2px]',
                                  isInquiry && hour === 'free' ? INQUIRY_FREE : HOUR_STYLE[hour],
                                )}
                              />
                            ))}
                          </span>
                          <small
                            aria-hidden
                            className={cn(
                              'truncate text-caption leading-tight',
                              cell.count === 0 ? 'text-ink-muted' : 'text-ink-sub',
                            )}
                          >
                            {main}
                            {held && (
                              // 좁은 폭(폰, 작은 PC)에서는 둘째 줄로 내려 "대기"가 잘리지 않게
                              <b className="block font-semibold text-status-held-ink xl:inline">
                                <span className="hidden xl:inline"> · </span>
                                {held}
                              </b>
                            )}
                          </small>
                        </button>
                      </td>
                    );
                  })}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {hasMoreRight && (
        // 옆으로 더 있다는 표시 (하루 판과 같다)
        <div
          aria-hidden
          className="pointer-events-none absolute inset-y-px right-px w-8 rounded-r-xl bg-linear-to-l from-paper to-transparent"
        />
      )}
    </div>
  );
}
