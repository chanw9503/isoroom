import { Link } from '@tanstack/react-router';

import { hourLabel } from '@client/shared/lib/kst-format';
import { formatWon } from '@client/shared/lib/money';
import { buttonVariants } from '@client/shared/ui/button';
import { cn } from '@client/shared/lib/cn';

import { BLOCKED_NOTE } from '../constants';
import type { FloorDay, FloorRoom, RoomStatus, When } from '../types';
import { freeRunFrom } from '../utils/free-run';

export type RoomBookingBarProps = {
  /** 고른 방. 없으면 "방을 골라 주세요" */
  room: FloorRoom | null;
  status: RoomStatus | null;
  day: FloorDay | null;
  when: When;
};

/**
 * 폰 층 지도 아래에 늘 떠 있는 예약 바 (안 B). 고른 방의 이름·가격·이어서 빈 시간과
 * "방 보기" / "예약하기"를 보여준다. 층 보기 구역 안에서만 붙어 있어서(sticky) 아래 안내를 가리지 않는다.
 */
export function RoomBookingBar({ room, status, day, when }: RoomBookingBarProps) {
  return (
    <section
      aria-label="고른 방 예약"
      aria-live="polite"
      className="sticky bottom-0 z-30 -mx-4 border-t border-rule bg-card px-4 pt-3 pb-[calc(12px+env(safe-area-inset-bottom))] shadow-sheet"
    >
      {room && status && day ? (
        <ChosenRoom room={room} status={status} day={day} when={when} />
      ) : (
        <div className="flex items-center gap-3">
          <p className="flex-1 text-sub text-ink-sub">방을 골라 주세요</p>
          <button type="button" disabled className={cn(buttonVariants(), 'h-12 flex-1')}>
            예약하기
          </button>
        </div>
      )}
    </section>
  );
}

function ChosenRoom({
  room,
  status,
  day,
  when,
}: {
  room: FloorRoom;
  status: RoomStatus;
  day: FloorDay;
  when: When;
}) {
  const run = status === 'free' ? freeRunFrom(day, room.id, when.hour) : null;
  const price =
    room.bookingMode === 'inquiry' ? '문의 후 예약' : `1시간 ${formatWon(room.hourlyRate)}`;
  const note = run
    ? `${hourLabel(run.from)}~${hourLabel(run.to)} 비어 있어요`
    : status === 'free'
      ? '이 시간은 예약할 수 없어요'
      : BLOCKED_NOTE[status];
  const primary =
    status === 'inquiry'
      ? { label: '대관 문의하기', from: when.hour as number | undefined }
      : run
        ? { label: `${hourLabel(when.hour)}부터 예약하기`, from: when.hour as number | undefined }
        : { label: '다른 시간 고르기', from: undefined };

  return (
    <div className="flex flex-col gap-2.5">
      <div className="flex flex-col gap-0.5">
        <div className="flex items-baseline justify-between gap-2">
          <span className="text-body font-bold">{room.name}</span>
          <span className="text-small text-ink-sub">
            최대 {room.capacity}명 · {price}
          </span>
        </div>
        <span
          className={cn('text-small', run ? 'font-semibold text-status-open-ink' : 'text-ink-sub')}
        >
          {note}
        </span>
      </div>
      <div className="flex gap-2">
        <Link
          to="/rooms/$roomId"
          params={{ roomId: room.id }}
          search={{ date: when.date, hour: when.hour }}
          className={cn(buttonVariants({ variant: 'outline' }), 'h-12 px-4')}
        >
          방 보기
        </Link>
        <Link
          to="/rooms/$roomId/time"
          params={{ roomId: room.id }}
          search={{ date: when.date, from: primary.from }}
          className={cn(buttonVariants(), 'h-12 flex-1')}
        >
          {primary.label}
        </Link>
      </div>
    </div>
  );
}
