import { Link } from '@tanstack/react-router';

import type { BookingView } from '@shared/schemas/booking';

import { buttonVariants } from '@client/shared/ui/button';
import { dateLabel, hourLabel } from '@client/shared/lib/kst-format';

import { BookingCard } from './booking-card';

export type BookingConfirmedViewProps = { booking: BookingView };

/** 예약 확정 (시안 S3): 확정 문장 → 예약 카드 → 들어가는 방법 */
export function BookingConfirmedView({ booking }: BookingConfirmedViewProps) {
  return (
    <div className="flex flex-1 flex-col gap-6">
      <div>
        <h1 className="text-page-title font-bold">예약이 확정됐어요</h1>
        <p className="mt-1.5 text-sub text-ink-sub">
          {dateLabel(booking.date)} {hourLabel(booking.startHour)}, {booking.roomName}에서 만나요.
        </p>
      </div>

      <BookingCard booking={booking} />

      {booking.doorGuide && (
        <section aria-labelledby="door-guide-title" className="rounded-xl bg-surface p-4">
          <h2 id="door-guide-title" className="text-section font-semibold">
            들어가는 방법
          </h2>
          <p className="mt-2 text-body whitespace-pre-line">{booking.doorGuide}</p>
        </section>
      )}

      <Link to="/rooms" className={buttonVariants({ variant: 'secondary', className: 'mt-auto' })}>
        층 지도로 가기
      </Link>
    </div>
  );
}
