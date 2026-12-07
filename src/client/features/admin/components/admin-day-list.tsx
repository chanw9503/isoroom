import { Link } from '@tanstack/react-router';
import { useId } from 'react';

import type { AdminBooking } from '@shared/schemas/admin';
import type { Clock, KstDate } from '@shared/time/kst';

import { hourLabel, remainingLabel } from '@client/lib/kst-format';

import { whoLabel } from '../utils/format';
import { AdminStatusBadge } from './admin-status-badge';

export type AdminDayListProps = {
  date: KstDate;
  bookings: readonly AdminBooking[];
  clock: Clock;
};

/** 폰 예약 확인: 그날 목록. 입금 대기(서버가 기한 임박순으로 줌)를 맨 위 묶음에 둔다. */
export function AdminDayList({ date, bookings, clock }: AdminDayListProps) {
  const pending = bookings.filter((b) => b.status === 'pending_payment');
  const rest = bookings.filter((b) => b.status !== 'pending_payment');

  if (bookings.length === 0) {
    return <p className="px-5 py-10 text-center text-sub text-ink-muted">이날은 예약이 없어요</p>;
  }

  return (
    <div className="flex flex-col">
      {pending.length > 0 && (
        <Group title="입금 대기" note="기한 임박순" date={date} bookings={pending} clock={clock} />
      )}
      {rest.length > 0 && (
        <Group title="예약" note="시작 시각순" date={date} bookings={rest} clock={clock} />
      )}
    </div>
  );
}

function Group({
  title,
  note,
  date,
  bookings,
  clock,
}: {
  title: string;
  note: string;
  date: KstDate;
  bookings: readonly AdminBooking[];
  clock: Clock;
}) {
  const headingId = useId();
  return (
    <section aria-labelledby={headingId}>
      <div className="flex items-baseline justify-between px-5 pt-4.5 pb-1.5">
        <h2 id={headingId} className="text-section font-bold">
          {title} <span className="text-ink-muted">{bookings.length}</span>
        </h2>
        <span className="text-caption text-ink-muted">{note}</span>
      </div>
      <ul>
        {bookings.map((booking) => (
          <li key={booking.id}>
            <Row date={date} booking={booking} clock={clock} />
          </li>
        ))}
      </ul>
    </section>
  );
}

function Row({ date, booking, clock }: { date: KstDate; booking: AdminBooking; clock: Clock }) {
  const left =
    booking.status === 'pending_payment' && booking.depositDeadlineAt !== null
      ? remainingLabel(clock, booking.depositDeadlineAt)
      : null;
  return (
    <Link
      to="/admin"
      search={{ date, selected: booking.id }}
      className="grid grid-cols-[62px_1fr_auto] items-start gap-3 border-b border-rule px-5 py-3.5 hover:bg-surface"
    >
      <div className="text-section leading-5.5 font-bold">
        {hourLabel(booking.startHour)}
        <div className="text-caption font-medium text-ink-muted">~{hourLabel(booking.endHour)}</div>
      </div>
      <div className="min-w-0">
        <div className="text-body leading-5.5 font-bold">{booking.roomName}</div>
        <div className="mt-0.5 text-small text-ink-sub">{whoLabel(booking)}</div>
      </div>
      <div className="flex flex-col items-end gap-1.5">
        <AdminStatusBadge status={booking.status} />
        {left && <span className="text-caption font-semibold text-status-held-ink">{left}</span>}
      </div>
    </Link>
  );
}
