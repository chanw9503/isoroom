import type { AdminBooking } from '@shared/schemas/admin';
import type { Clock } from '@shared/time/kst';

import { Button } from '@client/components/ui/button';
import { dateLabel, deadlineLabel, hourLabel, remainingLabel } from '@client/lib/kst-format';
import { formatWon } from '@client/lib/money';

import { payerLabel } from '../utils/format';

/** 이보다 많이 남았으면 "오늘 21:00까지"처럼 기한 시각으로 보여준다 */
const SHOW_CLOCK_AFTER_MS = 6 * 60 * 60_000;

export type PendingListProps = {
  bookings: AdminBooking[];
  clock: Clock;
  onConfirm: (booking: AdminBooking) => void;
};

/** 입금 대기 목록. 폰은 줄마다 아래에 넓은 버튼, PC는 한 줄 표처럼 (시안 A3·B2) */
export function PendingList({ bookings, clock, onConfirm }: PendingListProps) {
  return (
    <>
      {/* PC에서만 보이는 열 제목. 각 줄이 값을 그대로 읽어 주므로 읽기 프로그램에서는 숨긴다 */}
      <div
        aria-hidden
        data-testid="pending-columns"
        className="hidden border-b border-rule px-2 pb-2 text-caption text-ink-muted lg:grid lg:grid-cols-[minmax(10rem,1.2fr)_2fr_8rem_9rem_auto] lg:items-end lg:gap-3"
      >
        <span>보낼 때 이름</span>
        <span>방 · 일시</span>
        <span className="text-right">금액</span>
        <span className="text-right">기한</span>
        <span className="w-[5.5rem]" />
      </div>
      <ul aria-label="입금 대기 목록" className="border-t border-rule lg:border-t-0">
        {bookings.map((booking) => (
          <PendingRow key={booking.id} booking={booking} clock={clock} onConfirm={onConfirm} />
        ))}
      </ul>
    </>
  );
}

function PendingRow({
  booking,
  clock,
  onConfirm,
}: {
  booking: AdminBooking;
  clock: Clock;
  onConfirm: (booking: AdminBooking) => void;
}) {
  const name = payerLabel(booking);
  const deadline = booking.depositDeadlineAt ?? 0;
  const isFarDeadline = deadline - clock.now() > SHOW_CLOCK_AFTER_MS;
  const left = isFarDeadline ? deadlineLabel(clock, deadline) : remainingLabel(clock, deadline);

  return (
    <li
      aria-label={name}
      className="grid grid-cols-[1fr_auto] gap-x-3 gap-y-0.5 border-b border-rule px-5 py-4 lg:grid-cols-[minmax(10rem,1.2fr)_2fr_8rem_9rem_auto] lg:items-center lg:gap-y-0 lg:px-2 lg:py-3.5"
    >
      <span className="text-section font-bold">{name}</span>
      <span className="text-right text-section font-bold lg:order-3">
        {formatWon(booking.amount)}
      </span>
      <span className="text-small text-ink-sub lg:order-2 lg:text-sub">
        {booking.roomName} · {dateLabel(booking.date)} {hourLabel(booking.startHour)}~
        {hourLabel(booking.endHour)}
      </span>
      <span className="text-right text-small font-semibold text-status-held-ink lg:order-4">
        {left}
      </span>
      <Button
        className="col-span-2 mt-2.5 w-full lg:order-5 lg:col-span-1 lg:mt-0 lg:w-auto"
        size="default"
        aria-label={`${name} 입금 확인`}
        onClick={() => onConfirm(booking)}
      >
        입금 확인
      </Button>
    </li>
  );
}
