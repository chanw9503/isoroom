import { Check, Clock3, X } from 'lucide-react';

import type { AdminBooking } from '@shared/schemas/admin';

import { cn } from '@client/shared/lib/cn';

import { ADMIN_STATUS_LABEL } from '../utils/format';

const STYLE: Record<AdminBooking['status'], string> = {
  pending_payment:
    'bg-status-held-bg text-status-held-ink ring-1 ring-status-held-ink/20 ring-inset',
  confirmed: 'bg-ink text-on-ink',
  cancelled: 'bg-status-busy-bg text-status-busy-ink ring-1 ring-status-busy-ink/20 ring-inset',
  expired: 'bg-status-busy-bg text-status-busy-ink ring-1 ring-status-busy-ink/20 ring-inset',
};

export type AdminStatusBadgeProps = { status: AdminBooking['status']; className?: string };

/** 사장님 화면의 예약 상태. 색만으로 나누지 않고 글자와 아이콘을 함께 쓴다 (ADR 23) */
export function AdminStatusBadge({ status, className }: AdminStatusBadgeProps) {
  const Icon = status === 'pending_payment' ? Clock3 : status === 'confirmed' ? Check : X;
  return (
    <span
      className={cn(
        'inline-flex h-6 items-center gap-1 rounded-sm px-2 text-caption font-bold whitespace-nowrap',
        STYLE[status],
        className,
      )}
    >
      <Icon aria-hidden className="size-3.5" />
      {ADMIN_STATUS_LABEL[status]}
    </span>
  );
}
