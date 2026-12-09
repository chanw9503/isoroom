import { Link } from '@tanstack/react-router';

import type { BookingView } from '@shared/schemas/booking';

import { buttonVariants } from '@client/shared/ui/button';

import { BookingCard } from './booking-card';

export type BookingClosedViewProps = { booking: BookingView };

/** 취소·기한 지남 (시안 S4): 이유 문장 → 흑백 예약 카드 → 다시 예약하기 */
export function BookingClosedView({ booking }: BookingClosedViewProps) {
  const isExpired = booking.status === 'expired';
  return (
    <div className="flex flex-1 flex-col gap-6">
      <div>
        <h1 className="text-page-title font-bold">
          {isExpired ? '입금 기한이 지나 예약이 취소됐어요' : '예약이 취소됐어요'}
        </h1>
        <p className="mt-1.5 text-sub text-ink-sub">이미 입금하셨다면 사장님께 연락해 주세요.</p>
      </div>

      <BookingCard booking={booking} />

      <div className="mt-auto flex flex-col gap-2">
        <Link
          to="/rooms/$roomId/time"
          params={{ roomId: booking.roomId }}
          search={{ date: booking.date }}
          className={buttonVariants({ size: 'cta' })}
        >
          같은 방 다시 예약하기
        </Link>
        <Link to="/rooms" className={buttonVariants({ variant: 'ghost' })}>
          층 지도로 가기
        </Link>
      </div>
    </div>
  );
}
