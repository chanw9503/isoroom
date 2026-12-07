import { Link } from '@tanstack/react-router';
import { Plus } from 'lucide-react';

import type { AdminBooking } from '@shared/schemas/admin';
import type { KstDate } from '@shared/time/kst';

import { cn } from '@client/lib/cn';
import { dateLabel, monthDayLabel, WEEKDAY_SHORT } from '@client/lib/kst-format';
import { weekdayOf } from '@shared/time/kst';

import { ADMIN_STATUS_LABEL, shortRangeLabel } from '../utils/format';
import { cellKey } from '../utils/week';

const CHIP_STYLE: Record<AdminBooking['status'], string> = {
  pending_payment:
    'bg-status-held-bg text-status-held-ink ring-1 ring-status-held-ink/20 ring-inset',
  confirmed: 'bg-surface text-ink',
  cancelled: 'bg-status-busy-bg text-status-busy-ink',
  expired: 'bg-status-busy-bg text-status-busy-ink',
};

export type AdminWeekTableProps = {
  rooms: readonly { id: string; name: string; bookingMode: 'instant' | 'inquiry' }[];
  dates: readonly KstDate[];
  today: KstDate;
  cells: ReadonlyMap<string, AdminBooking[]>;
  /** 오른쪽 상세에 열린 예약 */
  selectedId: string | undefined;
  /** 칸의 "+"를 누르면 그 방·날짜로 빠른 입력을 연다. 오늘 이후의 연습실 칸에만 보인다 */
  onQuickEntry: (roomId: string, date: KstDate) => void;
};

/** PC 예약 확인: 방 × 7일 표. 칸에는 시간대, 이름(없으면 출처), 상태. */
export function AdminWeekTable({
  rooms,
  dates,
  today,
  cells,
  selectedId,
  onQuickEntry,
}: AdminWeekTableProps) {
  return (
    <table className="w-full table-fixed border-collapse">
      <thead>
        <tr className="border-b border-rule">
          <th scope="col" className="w-26">
            <span className="sr-only">방</span>
          </th>
          {dates.map((date) => (
            <th
              key={date}
              scope="col"
              className={cn(
                'px-2 py-2.5 text-left text-small font-semibold',
                date === today ? 'text-ink' : 'text-ink-sub',
              )}
            >
              {date === today && '오늘 '}
              {Number(date.slice(8))} ({WEEKDAY_SHORT[weekdayOf(date)]})
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rooms.map((room) => (
          <tr key={room.id} className="h-24 border-b border-rule align-top">
            <th scope="row" className="px-2 py-2.5 text-left text-sub font-bold">
              {room.name}
            </th>
            {dates.map((date) => (
              <td
                key={date}
                className={cn(
                  'group border-l border-rule p-1.5',
                  date === today && 'bg-surface/60',
                )}
              >
                <div className="flex flex-col gap-1">
                  {(cells.get(cellKey(room.id, date)) ?? []).map((booking) => (
                    <Link
                      key={booking.id}
                      to="/admin"
                      search={{ date, selected: booking.id }}
                      aria-label={`${room.name} ${dateLabel(date)} ${shortRangeLabel(booking)} ${booking.customerName ?? '이름 없음'} ${ADMIN_STATUS_LABEL[booking.status]}`}
                      aria-current={booking.id === selectedId ? 'true' : undefined}
                      className={cn(
                        'block rounded-sm px-1.75 py-1.25 text-caption leading-4 hover:brightness-95',
                        'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink',
                        CHIP_STYLE[booking.status],
                        booking.id === selectedId && 'outline-2 outline-offset-1 outline-ink',
                      )}
                    >
                      <div className="font-bold">{shortRangeLabel(booking)}</div>
                      <div className="truncate">{booking.customerName ?? '이름 없음'}</div>
                      <div className="font-bold">{ADMIN_STATUS_LABEL[booking.status]}</div>
                    </Link>
                  ))}
                  {room.bookingMode === 'instant' && date >= today && (
                    <button
                      type="button"
                      aria-label={`${room.name} ${dateLabel(date)} 빠른 입력`}
                      onClick={() => onQuickEntry(room.id, date)}
                      className={cn(
                        'flex h-8 items-center justify-center rounded-sm text-ink-muted opacity-0 group-hover:opacity-100 hover:bg-surface focus-visible:opacity-100',
                        'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink',
                      )}
                    >
                      <Plus aria-hidden className="size-4" />
                    </button>
                  )}
                </div>
              </td>
            ))}
          </tr>
        ))}
      </tbody>
      <caption className="sr-only">{`${monthDayLabel(dates[0] ?? today)}부터 7일 예약`}</caption>
    </table>
  );
}
