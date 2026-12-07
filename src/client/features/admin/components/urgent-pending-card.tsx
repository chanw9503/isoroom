import { Link } from '@tanstack/react-router';
import { ChevronRight, Clock3 } from 'lucide-react';

import type { AdminBooking } from '@shared/schemas/admin';
import type { Clock } from '@shared/time/kst';

import { cn } from '@client/lib/cn';
import { monthDayLabel } from '@client/lib/kst-format';

import { payerLabel } from '../utils/format';
import { deadlineLeft } from '../utils/pending';
import { hourRangeLabel } from '../utils/quick';

export type UrgentPendingCardProps = {
  booking: AdminBooking;
  clock: Clock;
};

/** 폰 예약판 위: 기한이 가장 가까운 입금 대기 한 건. 누르면 그 날짜의 판과 상세가 열린다 (ADR 33) */
export function UrgentPendingCard({ booking, clock }: UrgentPendingCardProps) {
  const left =
    booking.depositDeadlineAt === null ? null : deadlineLeft(clock, booking.depositDeadlineAt);
  return (
    <Link
      to="/admin"
      search={{ date: booking.date, selected: booking.id }}
      className="flex min-h-touch-min items-center gap-3 rounded-xl border border-status-held-edge bg-status-held-bg px-3.5 py-2.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
    >
      <Clock3
        aria-hidden
        className={cn('size-5 shrink-0', left?.isUrgent ? 'text-danger' : 'text-status-held-ink')}
      />
      <span className="flex min-w-0 flex-1 flex-col leading-snug">
        <span className="text-caption font-semibold text-status-held-ink">가장 급한 입금 대기</span>
        <span className="truncate text-small font-bold text-ink">
          {payerLabel(booking)} · {booking.roomName} {monthDayLabel(booking.date)}{' '}
          {hourRangeLabel(booking.startHour, booking.endHour)}
        </span>
        {left && (
          <span
            className={cn(
              'text-caption font-semibold',
              left.isUrgent ? 'text-danger' : 'text-status-held-ink',
            )}
          >
            {left.label}
          </span>
        )}
      </span>
      <ChevronRight aria-hidden className="size-5 shrink-0 text-ink-muted" />
    </Link>
  );
}
