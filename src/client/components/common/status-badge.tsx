import { CircleDot, Clock3, Mail, X } from 'lucide-react';

import { cn } from '@client/lib/cn';

export type BookingStatus = 'free' | 'held' | 'booked' | 'inquiry';

/** 상태는 색만으로 나누지 않고 글자를 함께 쓴다 (ADR 23) */
export const STATUS_LABEL: Record<BookingStatus, string> = {
  free: '예약 가능',
  held: '예약 중',
  booked: '예약됨',
  inquiry: '문의 후 예약',
};

const STYLE: Record<BookingStatus, string> = {
  free: 'bg-ink text-on-ink',
  held: 'bg-status-held-bg text-status-held-ink',
  booked: 'bg-status-busy-bg text-status-busy-ink',
  inquiry: 'border border-dashed border-field-border bg-card text-ink-sub',
};

const ICON = { free: CircleDot, held: Clock3, booked: X, inquiry: Mail } as const;

export type StatusBadgeProps = { status: BookingStatus; className?: string };

export function StatusBadge({ status, className }: StatusBadgeProps) {
  const Icon = ICON[status];
  return (
    <span
      className={cn(
        'inline-flex h-6 items-center gap-1 rounded-sm px-2 text-caption font-semibold whitespace-nowrap',
        STYLE[status],
        className,
      )}
    >
      <Icon aria-hidden className="size-3.5" />
      {STATUS_LABEL[status]}
    </span>
  );
}
