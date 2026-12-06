import { Link } from '@tanstack/react-router';

import { STATUS_LABEL, StatusBadge } from '@client/components/common/status-badge';
import { cn } from '@client/lib/cn';

import type { FloorDay, FloorRoom, RoomStatus, When } from '../types';
import { equipmentIcons } from '../utils/equipment';
import { toMapRects, type MapOrientation } from '../utils/map-rects';
import { roomStatusAt } from '../utils/room-status';
import { EquipmentIcons } from './equipment-icons';

export type FloorMapProps = {
  rooms: FloorRoom[];
  day: FloorDay;
  when: When;
  orientation: MapOrientation;
  /** 새 날짜를 불러오는 중이라 보이는 상태가 이전 날짜 것일 때 */
  isStale: boolean;
};

/** 위에서 본 층 지도. 방을 누르면 방 보기로 간다. */
export function FloorMap({ rooms, day, when, orientation, isStale }: FloorMapProps) {
  const { rects, aspect } = toMapRects(rooms, orientation);

  return (
    <div
      className="relative w-full rounded-xl border-2 border-ink bg-floor"
      style={{ aspectRatio: aspect }}
      aria-busy={isStale}
    >
      {rooms.map((room) => {
        const rect = rects.find((r) => r.id === room.id);
        if (!rect) return null;
        const status = roomStatusAt(room, day, when.hour);
        const style = {
          left: `${rect.left}%`,
          top: `${rect.top}%`,
          width: `${rect.width}%`,
          height: `${rect.height}%`,
        };
        const className = cn(
          'absolute flex flex-col items-start gap-1 overflow-hidden border border-ink/40 p-1.5 text-left lg:gap-1.5 lg:p-3',
          CELL_STYLE[status],
        );
        const label = roomLabel(room, status);
        const body = <RoomCellBody room={room} status={status} />;

        if (isStale) {
          return (
            <button
              key={room.id}
              type="button"
              aria-label={label}
              aria-disabled="true"
              className={cn(className, 'opacity-60')}
              style={style}
            >
              {body}
            </button>
          );
        }
        return (
          <Link
            key={room.id}
            to="/rooms/$roomId"
            params={{ roomId: room.id }}
            search={{ date: when.date, hour: when.hour }}
            aria-label={label}
            className={cn(
              className,
              'focus-visible:z-10 focus-visible:outline-2 focus-visible:outline-ink',
            )}
            style={style}
          >
            {body}
          </Link>
        );
      })}
    </div>
  );
}

function RoomCellBody({ room, status }: { room: FloorRoom; status: RoomStatus }) {
  return (
    <>
      <span className="flex w-full flex-wrap items-center justify-between gap-1">
        <span
          className={cn(
            'text-small font-bold whitespace-nowrap',
            status === 'booked' && 'text-ink-muted',
          )}
        >
          {room.name}
        </span>
        <StatusBadge status={status} className="h-5 gap-0.5 px-1.5 text-[11px] [&_svg]:size-3" />
      </span>
      <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
        <EquipmentIcons equipment={room.equipment} />
        <span className="text-caption text-ink-muted">{room.capacity}명</span>
      </span>
    </>
  );
}

const CELL_STYLE: Record<RoomStatus, string> = {
  free: 'bg-card',
  held: 'bg-card',
  // 예약된 방은 바닥에 빗금
  booked:
    'bg-surface bg-[repeating-linear-gradient(135deg,transparent_0_6px,var(--color-rule)_6px_8px)]',
  inquiry: 'bg-card',
};

/** 스크린리더가 읽는 이름: "관현악 A, 예약 가능, 업라이트 피아노, 보면대 6개, 최대 6명" */
function roomLabel(room: FloorRoom, status: RoomStatus): string {
  const instruments = equipmentIcons(room.equipment).map((i) => i.label);
  return [room.name, STATUS_LABEL[status], ...instruments, `최대 ${room.capacity}명`].join(', ');
}
