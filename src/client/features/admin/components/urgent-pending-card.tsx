import { Link } from '@tanstack/react-router';
import { ChevronRight, Clock3 } from 'lucide-react';

import type { AdminBooking } from '@shared/schemas/admin';
import type { Clock, KstDate } from '@shared/time/kst';

import { cn } from '@client/lib/cn';
import { monthDayLabel } from '@client/lib/kst-format';

import { bookingText } from '../utils/board';

export type UrgentPendingCardProps = {
  booking: AdminBooking;
  clock: Clock;
  /** 보고 있는 판의 날짜. 카드 예약이 같은 날이면 날짜를 뺀다 */
  boardDate: KstDate;
};

/** 폰 예약판 위: 기한이 가장 가까운 입금 대기 한 건. 누르면 그 날짜의 판과 상세가 열린다 (ADR 33) */
export function UrgentPendingCard({ booking, clock, boardDate }: UrgentPendingCardProps) {
  const { name, range, left, isUrgent } = bookingText(booking, clock);
  const day = booking.date === boardDate ? '' : `${monthDayLabel(booking.date)} `;
  return (
    <Link
      to="/admin"
      search={{ date: booking.date, selected: booking.id }}
      className="flex min-h-touch-min items-center gap-3 rounded-xl border border-status-held-edge bg-status-held-bg px-3.5 py-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
    >
      <Clock3
        aria-hidden
        className={cn('size-5 shrink-0', isUrgent ? 'text-danger' : 'text-status-held-ink')}
      />
      <span className="flex min-w-0 flex-1 flex-col leading-snug">
        {/* 위 요약 줄에 "입금 대기 N건"이 있어 눈에는 두 줄로 충분하다 */}
        <span className="sr-only">가장 급한 입금 대기 </span>
        <span className="truncate text-small font-bold text-ink">
          {name} · {booking.roomName} {day}
          {range}
        </span>
        {left && (
          <span
            className={cn(
              'text-caption font-semibold',
              isUrgent ? 'text-danger' : 'text-status-held-ink',
            )}
          >
            {left}
          </span>
        )}
      </span>
      <ChevronRight aria-hidden className="size-5 shrink-0 text-ink-muted" />
    </Link>
  );
}
