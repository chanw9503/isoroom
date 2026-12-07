import type { BookingStatus } from '@shared/constants/booking-status';
import type { BookingView } from '@shared/schemas/booking';

import { cn } from '@client/shared/lib/cn';
import { dateLabel, hourLabel } from '@client/shared/lib/kst-format';
import { formatWon } from '@client/shared/lib/money';

import { RoomScene } from './room-scene';

export type BookingCardProps = {
  booking: Pick<
    BookingView,
    'code' | 'roomName' | 'date' | 'startHour' | 'endHour' | 'status' | 'headcount' | 'amount'
  >;
};

/** 상태는 색만으로 나누지 않고 글자를 함께 쓴다 (ADR 23) */
const STATUS: Record<BookingStatus, { label: string; chip: string }> = {
  pending_payment: { label: '입금 대기', chip: 'bg-status-held-ink/92' },
  confirmed: { label: '예약 확정', chip: 'bg-status-open-ink/92' },
  expired: { label: '취소됨', chip: 'bg-ink/70' },
  cancelled: { label: '취소됨', chip: 'bg-ink/70' },
};

/**
 * 예약 카드 (시안 J, ADR 28): 위는 방 그림 위에 상태·방 이름·날짜, 아래는 인원·금액·예약번호.
 * 취소되거나 기한이 지난 예약은 흑백으로 보인다.
 */
export function BookingCard({ booking }: BookingCardProps) {
  const isClosed = booking.status === 'expired' || booking.status === 'cancelled';
  const status = STATUS[booking.status];
  return (
    <section
      aria-label="예약 정보"
      className="overflow-hidden rounded-xl border border-rule bg-card"
    >
      <div className={cn('relative h-42', isClosed && 'grayscale')}>
        <RoomScene />
        <div className="absolute inset-0 bg-linear-to-b from-ink/0 from-35% to-ink/75" />
        <span
          className={cn(
            'absolute top-9.5 left-4 rounded-full px-2.5 py-1 text-caption font-bold text-on-ink',
            status.chip,
          )}
        >
          {status.label}
        </span>
        <div className="absolute bottom-3.5 left-4.5 text-on-ink">
          <p className="text-page-title font-semibold">{booking.roomName}</p>
          <p className="text-sub font-medium opacity-92">
            {dateLabel(booking.date)} · {hourLabel(booking.startHour)}~{hourLabel(booking.endHour)}
          </p>
        </div>
      </div>
      <dl className="m-0 grid grid-cols-3 gap-2 px-4.5 pt-3.5 pb-4">
        <Cell
          term="인원"
          value={booking.headcount === null ? '-' : `${booking.headcount}명`}
          isDim={isClosed}
        />
        <Cell term="금액" value={formatWon(booking.amount)} isDim={isClosed} />
        <Cell term="예약번호" value={booking.code} isDim={isClosed} />
      </dl>
    </section>
  );
}

function Cell({ term, value, isDim }: { term: string; value: string; isDim: boolean }) {
  return (
    <div className="flex flex-col gap-1">
      <dt className="text-caption text-ink-muted">{term}</dt>
      <dd className={cn('m-0 text-body font-semibold tabular-nums', isDim && 'text-ink-muted')}>
        {value}
      </dd>
    </div>
  );
}
