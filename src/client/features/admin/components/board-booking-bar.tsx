import { Tooltip } from '@base-ui/react/tooltip';

import type { AdminBooking } from '@shared/schemas/admin';
import type { Clock } from '@shared/time/kst';

import { cn } from '@client/lib/cn';
import { formatWon } from '@client/lib/money';

import { bookingText } from '../utils/board';
import { ADMIN_STATUS_LABEL, SOURCE_LABEL } from '../utils/format';

export type BoardBookingBarProps = {
  roomName: string;
  booking: AdminBooking;
  /** 몇 시간짜리 (막대 폭) */
  hours: number;
  clock: Clock;
  isSelected: boolean;
  onOpen: () => void;
};

/** 예약판의 예약 막대 (마우스용). 시작 칸 안에 그리고 시간 수만큼 옆 칸을 덮는다 */
export function BoardBookingBar({
  roomName,
  booking,
  hours,
  clock,
  isSelected,
  onOpen,
}: BoardBookingBarProps) {
  const isPending = booking.status === 'pending_payment';
  const { name, range, left, isUrgent } = bookingText(booking, clock);
  const isShort = hours === 1;
  // 입금 대기는 막대 색이 알리므로 글은 남은 시간만 (기한이 지났으면 상태)
  const sub = isPending
    ? (left ?? ADMIN_STATUS_LABEL[booking.status])
    : isShort
      ? SOURCE_LABEL[booking.source]
      : `${range} · ${SOURCE_LABEL[booking.source]}`;

  const status = `${ADMIN_STATUS_LABEL[booking.status]}${left ? ` · ${left}` : ''}`;

  return (
    // 마우스를 올리면 요약 (PC). 키보드·읽기 프로그램은 칸 이름에서 상태·이름·시간·남은 시간을 듣고, 출처·금액은 상세에서 본다
    <Tooltip.Root>
      <Tooltip.Trigger
        delay={300}
        render={
          <button
            type="button"
            tabIndex={-1}
            aria-label={`${roomName} ${range} ${name} ${ADMIN_STATUS_LABEL[booking.status]}`}
            aria-current={isSelected || undefined}
            onClick={(event) => {
              // 칸의 누르기(빈 칸 → 빠른 입력)로 번지지 않게
              event.stopPropagation();
              onOpen();
            }}
            style={{ width: `calc(${hours * 100}% - 6px)` }}
            className={cn(
              'absolute inset-y-1.5 left-0.75 z-2 flex flex-col justify-center overflow-hidden rounded-md border px-2 text-left leading-tight lg:px-2.5',
              'hover:border-ink group-focus-visible:outline-2 group-focus-visible:outline-offset-1 group-focus-visible:outline-ink',
              isPending
                ? 'border-status-held-edge bg-status-held-bg'
                : 'border-control-border bg-status-busy-bg',
              isSelected && 'outline-2 outline-offset-1 outline-ink',
            )}
          >
            <span className="truncate text-small font-bold text-ink">{name}</span>
            <span
              className={cn(
                'truncate text-caption',
                isPending
                  ? cn('font-semibold', isUrgent ? 'text-danger' : 'text-status-held-ink')
                  : 'text-status-busy-ink',
              )}
            >
              {sub}
            </span>
          </button>
        }
      />
      <Tooltip.Portal>
        <Tooltip.Positioner side="top" sideOffset={6} className="z-(--z-sheet)">
          <Tooltip.Popup
            role="tooltip"
            className="flex max-w-72 flex-col gap-0.5 rounded-lg border border-rule bg-card px-3 py-2 text-small shadow-pop"
          >
            <b className="text-sub text-ink">{name}</b>
            <span className="text-ink-sub">
              {SOURCE_LABEL[booking.source]} · {range} · {formatWon(booking.amount)}
            </span>
            <span
              className={cn(
                'font-semibold',
                isPending ? (isUrgent ? 'text-danger' : 'text-status-held-ink') : 'text-ink-sub',
              )}
            >
              {status}
            </span>
          </Tooltip.Popup>
        </Tooltip.Positioner>
      </Tooltip.Portal>
    </Tooltip.Root>
  );
}
