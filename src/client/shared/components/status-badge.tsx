import { Clock3, Mail, X } from 'lucide-react';

import { cn } from '@client/shared/lib/cn';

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
  held: 'bg-status-held-bg text-status-held-ink ring-1 ring-status-held-ink/20 ring-inset',
  booked: 'bg-status-busy-bg text-status-busy-ink ring-1 ring-status-busy-ink/20 ring-inset',
  inquiry: 'border border-dashed border-field-border bg-card text-ink',
};

const SIZE = {
  sm: 'h-5 gap-1 px-1.5 text-[11px] [&_svg]:size-3',
  md: 'h-6.5 gap-1 px-2 text-caption [&_svg]:size-3.5',
} as const;

export type StatusBadgeProps = {
  status: BookingStatus;
  size?: keyof typeof SIZE;
  className?: string;
};

export function StatusBadge({ status, size = 'sm', className }: StatusBadgeProps) {
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-sm font-bold whitespace-nowrap',
        SIZE[size],
        STYLE[status],
        className,
      )}
    >
      <StatusMark status={status} />
      {STATUS_LABEL[status]}
    </span>
  );
}

function StatusMark({ status }: { status: BookingStatus }) {
  if (status === 'free') return <span aria-hidden className="size-1.5 rounded-full bg-on-ink" />;
  if (status === 'held') return <Clock3 aria-hidden />;
  if (status === 'booked') return <X aria-hidden />;
  return <Mail aria-hidden />;
}
