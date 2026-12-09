import { hourLabel } from '@client/shared/lib/kst-format';
import { formatWon } from '@client/shared/lib/money';

import { BLOCKED_NOTE } from '../constants';
import type { FloorDay, FloorRoom, RoomStatus } from '../types';
import { freeRunFrom } from '../utils/free-run';
import type { MapRect } from '../utils/map-rects';

export type RoomPeekCardProps = {
  id: string;
  room: FloorRoom;
  rect: MapRect;
  day: FloorDay;
  hour: number;
  status: RoomStatus;
};

/**
 * PC 지도에서 방에 마우스를 올리거나 키보드로 옮기면 뜨는 작은 카드 (시안 1-5).
 * 지도 밖으로 나가지 않게 방이 아래쪽이면 위에, 오른쪽이면 오른쪽 끝에 맞춘다.
 */
export function RoomPeekCard({ id, room, rect, day, hour, status }: RoomPeekCardProps) {
  const run = status === 'free' ? freeRunFrom(day, room.id, hour) : null;
  const isLow = rect.top + rect.height > 60;
  const isRight = rect.left + rect.width / 2 > 60;
  const style = {
    ...(isLow
      ? { bottom: `calc(${100 - rect.top}% + 8px)` }
      : { top: `calc(${rect.top + rect.height}% + 8px)` }),
    ...(isRight ? { right: `${100 - rect.left - rect.width}%` } : { left: `${rect.left}%` }),
  };
  const price =
    room.bookingMode === 'inquiry' ? '문의 후 예약' : `1시간 ${formatWon(room.hourlyRate)}`;
  return (
    <div
      id={id}
      role="tooltip"
      className="pointer-events-none absolute z-40 flex w-64 flex-col gap-2 rounded-lg bg-card p-4 shadow-pop"
      style={style}
    >
      <span className="text-section font-bold">{room.name}</span>
      <span className="text-small text-ink-sub">
        최대 {room.capacity}명 · {price}
      </span>
      <span className="h-px bg-rule" />
      <span
        className={
          run ? 'text-small font-semibold text-status-open-ink' : 'text-small text-ink-sub'
        }
      >
        {run
          ? `${hourLabel(run.from)}~${hourLabel(run.to)} 비어 있어요`
          : status === 'free'
            ? '이 시간은 예약할 수 없어요'
            : BLOCKED_NOTE[status]}
      </span>
      <span className="text-caption text-ink-muted">누르면 시간 고르고 예약해요</span>
    </div>
  );
}
