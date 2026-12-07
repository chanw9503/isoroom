import type { AdminBooking } from '@shared/schemas/admin';
import { weekdayOf, type KstDate } from '@shared/time/kst';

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

export type AdminWeekBoardProps = {
  rooms: readonly BoardRoom[];
  /** 보는 날. 이날부터 7일 */
  start: KstDate;
  today: KstDate;
  bookings: readonly AdminBooking[];
  /** 칸을 누르면 그날 하루 판으로 */
  onOpenDay: (date: KstDate) => void;
};

/** 주 보기: 방 × 7일. 칸마다 영업시간 띠와 "N건 · N시간 · 대기 N" (ADR 33) */
export function AdminWeekBoard({ rooms, start, today, bookings, onOpenDay }: AdminWeekBoardProps) {
  const dates = weekDates(start);
  return (
    <div className="overflow-x-auto overscroll-x-contain rounded-xl border border-rule">
      <table
        aria-label={`주간 예약, ${dateLabel(start)}부터 7일`}
        className="w-full min-w-max table-fixed border-collapse lg:min-w-0"
      >
        <thead>
          <tr className="border-b border-rule">
            <th scope="col" className="sticky left-0 z-1 w-24 bg-paper lg:w-37">
              <span className="sr-only">방</span>
            </th>
            {dates.map((date) => (
              <th
                key={date}
                scope="col"
                aria-label={dateLabel(date)}
                className={cn(
                  'w-21 px-2 py-2 text-left text-caption font-medium lg:w-auto lg:px-3 lg:text-small',
                  date === today ? 'font-bold text-ink' : 'text-ink-muted',
                )}
              >
                {date === today && <span className="hidden lg:inline">오늘 </span>}
                {Number(date.slice(8))} ({WEEKDAY_SHORT[weekdayOf(date)]})
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rooms.map((room) => (
            <tr key={room.id} className="border-b border-rule last:border-b-0">
              <th
                scope="row"
                className="sticky left-0 z-1 border-r border-rule bg-paper px-2.5 text-left text-small font-bold lg:px-3.5 lg:text-sub"
              >
                {room.name}
              </th>
              {dates.map((date) => {
                const cell = weekCell(bookings, room.id, date);
                const label = weekCellLabel(cell);
                const { main, held } = weekCellParts(cell);
                return (
                  <td key={date} className="h-15 border-l border-rule p-0 lg:h-16">
                    <button
                      type="button"
                      aria-label={`${room.name} ${dateLabel(date)} ${label}`}
                      onClick={() => onOpenDay(date)}
                      className="flex size-full flex-col justify-center gap-1 px-2 text-left hover:bg-surface focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ink lg:px-3"
                    >
                      <span
                        aria-hidden
                        className="grid h-2.5 grid-cols-12 gap-px lg:h-3 lg:gap-0.5"
                      >
                        {cell.strip.map((hour, index) => (
                          <i key={index} className={cn('rounded-[2px]', HOUR_STYLE[hour])} />
                        ))}
                      </span>
                      <small
                        aria-hidden
                        className="truncate text-caption leading-tight text-ink-sub"
                      >
                        {main}
                        {held && (
                          <b className="block font-semibold text-status-held-ink lg:inline">
                            <span className="hidden lg:inline"> · </span>
                            {held}
                          </b>
                        )}
                      </small>
                    </button>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
