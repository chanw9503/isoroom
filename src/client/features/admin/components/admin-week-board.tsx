import { useRef } from 'react';

import type { AdminBooking } from '@shared/schemas/admin';
import { weekdayOf, type KstDate } from '@shared/time/kst';

import { ScrollMoreFade } from '@client/shared/components/scroll-more-fade';
import { useHasMoreRight } from '@client/shared/hooks/use-has-more-right';
import { cn } from '@client/shared/lib/cn';
import { dateLabel, WEEKDAY_SHORT } from '@client/shared/lib/kst-format';

import type { BoardRoom } from '../utils/board';
import { weekCell, weekCellLabel, weekDates, type WeekHour } from '../utils/week';

/**
 * 띠 한 시간의 색. 틈·둥근 끝 없이 이어 그려서, 찬 시간만 진하게 튀어나온다 (빈 시간은 옅은 바탕).
 * 입금 대기는 색만이 아니라 빗금과 글자("대기 N")로도 알린다.
 */
const HOUR_STYLE: Record<WeekHour, string> = {
  busy: 'bg-status-busy-ink',
  held: 'bg-[repeating-linear-gradient(135deg,var(--color-status-held-edge)_0_2px,var(--color-status-held-bg)_2px_4px)]',
  free: '',
};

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

/**
 * 주 보기: 방 × 7일. 칸마다 영업시간 띠와 "N시간 · N건", "대기 N" (ADR 33).
 * 빈 칸은 띠 바탕만 두고 글자를 쓰지 않는다 (찬 칸이 한눈에 보이게). 읽기 이름에는 "비어 있음"이 그대로 있다.
 */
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
                      // 오늘은 글자와 굵기, 위쪽 진한 선으로도 알린다 (바탕색만으로는 거의 안 보인다)
                      isToday
                        ? 'bg-surface font-bold text-ink shadow-[inset_0_2px_0_var(--color-ink)]'
                        : 'text-ink-muted',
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
                    {/* 칸마다 되풀이하지 않고 방 이름 아래 한 번만 */}
                    {isInquiry && (
                      <>
                        {' '}
                        <span className="block text-caption font-normal text-ink-muted">
                          문의로 받음
                        </span>
                      </>
                    )}
                  </th>
                  {dates.map((date) => {
                    const cell = weekCell(bookings, room.id, date);
                    const isEmpty = cell.count === 0;
                    return (
                      <td key={date} className="h-15 border-l border-rule p-0 lg:h-16">
                        <button
                          type="button"
                          disabled={isStale}
                          aria-label={`${room.name} ${dateLabel(date)} ${weekCellLabel(cell, { isInquiry })}`}
                          onClick={() => onOpenDay(date)}
                          // 마우스 표시는 바탕 대신 안쪽 테두리 (오늘 열 바탕과 겹치지 않게)
                          className="flex size-full flex-col justify-start gap-1.5 px-2 pt-3 text-left hover:shadow-[inset_0_0_0_1px_var(--color-control-border)] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ink disabled:cursor-progress lg:px-3 lg:pt-4"
                        >
                          {/* 띠는 칸 위쪽에 붙여 모든 칸에서 같은 높이. 문의 방의 빈 날은 띠도 없다 (받을 수 있는 빈 시간이 아니므로) */}
                          <span
                            aria-hidden
                            className={cn(
                              'grid h-1.5 grid-cols-12 lg:h-2',
                              isInquiry && isEmpty ? 'invisible' : 'bg-status-busy-bg',
                            )}
                          >
                            {cell.strip.map((hour, index) => (
                              <i key={index} className={HOUR_STYLE[hour]} />
                            ))}
                          </span>
                          {!isEmpty && (
                            <span
                              aria-hidden
                              className="flex min-w-0 flex-col leading-tight xl:flex-row xl:items-baseline xl:gap-1.5"
                            >
                              {/* 읽기 이름("2건 · 4시간")과 같은 순서. 굵기로 시간을 앞세운다 */}
                              {/* 좁은 칸(1024px 등)에서는 "2건 ·" 뒤에서 줄을 바꿔 시간이 잘리지 않게 */}
                              <span>
                                <span className="text-caption whitespace-nowrap text-ink-muted">
                                  {cell.count}건 ·{' '}
                                </span>
                                <b className="text-small font-semibold whitespace-nowrap text-ink">
                                  {cell.hours}시간
                                </b>
                              </span>
                              {cell.pending > 0 && (
                                // 좁은 폭에서는 둘째 줄로 내려 "대기"가 잘리지 않게
                                <b className="text-caption font-semibold whitespace-nowrap text-status-held-ink">
                                  대기 {cell.pending}
                                </b>
                              )}
                            </span>
                          )}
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
      <ScrollMoreFade isShown={hasMoreRight} />
    </div>
  );
}
