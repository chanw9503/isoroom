import { Clock3, Phone } from 'lucide-react';
import type { ReactNode } from 'react';

import type { AdminBookingDetail } from '@shared/schemas/admin';
import { kstTimeOf, type Clock } from '@shared/time/kst';

import { cn } from '@client/lib/cn';
import { dateLabel, hourLabel } from '@client/lib/kst-format';
import { formatWon } from '@client/lib/money';
import { buttonVariants } from '@client/components/ui/button';

import { eventLabel, nameLabel, phoneLabel, SOURCE_LABEL } from '../utils/format';
import { deadlineLeft } from '../utils/pending';
import { AdminStatusBadge } from './admin-status-badge';

export type BookingDetailProps = {
  booking: AdminBookingDetail;
  clock: Clock;
  /** 위 왼쪽(뒤로 가기)이나 아래(버튼) 자리 */
  leading?: ReactNode;
  actions?: ReactNode;
};

/** 예약 상세: 손님 정보, 일시, 금액, 입금자명, 출처, 상태 이력 */
export function BookingDetail({ booking, clock, leading, actions }: BookingDetailProps) {
  const left =
    booking.status === 'pending_payment' && booking.depositDeadlineAt !== null
      ? deadlineLeft(clock, booking.depositDeadlineAt)
      : null;

  return (
    <section aria-label="예약 상세" className="flex flex-1 flex-col">
      <header className="flex items-center gap-1 px-5 pt-4 pb-3">
        {leading}
        <h2 className="flex-1 text-page-title font-bold">{booking.customerName ?? '이름 없음'}</h2>
        <AdminStatusBadge status={booking.status} />
      </header>

      {left && (
        <p className="mx-5 flex items-center gap-2.5 rounded-xl bg-status-held-bg px-4 py-3.5 text-sub">
          <Clock3
            aria-hidden
            className={cn('size-5', left.isUrgent ? 'text-danger' : 'text-status-held-ink')}
          />
          <span>
            입금 기한{' '}
            <b className={left.isUrgent ? 'text-danger' : 'text-status-held-ink'}>{left.label}</b>
          </span>
        </p>
      )}

      <dl className="px-5 pt-1.5">
        <Item label="방·일시">
          {booking.roomName} · {dateLabel(booking.date)} {hourLabel(booking.startHour)}~
          {hourLabel(booking.endHour)}
        </Item>
        <Item label="금액">
          <span className="text-figure font-bold">{formatWon(booking.amount)}</span>
        </Item>
        {booking.payerName && <Item label="보낼 때 이름">{booking.payerName}</Item>}
        {booking.phone && (
          <Item label="연락처">
            <span className="inline-flex items-center gap-1.5">
              {phoneLabel(booking.phone)}
              <a
                href={`tel:${booking.phone}`}
                aria-label={`${nameLabel(booking)} 님에게 전화 걸기`}
                className={buttonVariants({
                  variant: 'outline',
                  size: 'icon',
                  className: '-my-1.5',
                })}
              >
                <Phone aria-hidden className="size-4.5" />
              </a>
            </span>
          </Item>
        )}
        <Item label={booking.headcount ? '인원 · 출처' : '출처'}>
          {booking.headcount ? `${booking.headcount}명 · ` : ''}
          {SOURCE_LABEL[booking.source]}
        </Item>
        <Item label="예약번호">{booking.code}</Item>
        {booking.memo && <Item label="메모">{booking.memo}</Item>}
      </dl>

      <div className="px-5 pt-4.5">
        <h3 className="mb-2.5 text-section font-bold">상태 이력</h3>
        <ol className="flex flex-col gap-2.5">
          {booking.events.map((event) => {
            const at = kstTimeOf(event.createdAt);
            return (
              <li key={`${event.createdAt}-${event.toStatus}`} className="flex gap-2.5">
                <span aria-hidden className="mt-1.5 size-2.5 shrink-0 rounded-full bg-ink-muted" />
                <div>
                  <div className="text-sub font-semibold">{eventLabel(event)}</div>
                  <div className="text-caption text-ink-muted">
                    {dateLabel(at.date)} {String(at.hour).padStart(2, '0')}:
                    {String(at.minute).padStart(2, '0')}
                  </div>
                </div>
              </li>
            );
          })}
        </ol>
      </div>

      {actions && <div className="mt-auto border-t border-rule px-5 pt-3 pb-6">{actions}</div>}
    </section>
  );
}

function Item({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex min-h-13 items-center justify-between gap-3 border-b border-rule last:border-b-0">
      <dt className="text-sub whitespace-nowrap text-ink-muted">{label}</dt>
      <dd className="m-0 text-right text-body font-semibold">{children}</dd>
    </div>
  );
}
