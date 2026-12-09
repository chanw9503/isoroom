import { Link } from '@tanstack/react-router';
import { Check } from 'lucide-react';
import { useId, useState } from 'react';

import { STATUS_LABEL, StatusBadge } from '@client/shared/components/status-badge';
import { cn } from '@client/shared/lib/cn';
import { formatWon } from '@client/shared/lib/money';

import type { FloorDay, FloorLayout, FloorRoom, RoomStatus, When } from '../types';
import { equipmentIcons } from '../utils/equipment';
import { toMapDoors, toMapRects, type MapDoor, type MapOrientation } from '../utils/map-rects';
import { corridorSpot } from '../utils/corridor';
import { roomStatusAt } from '../utils/room-status';
import { EquipmentIcons } from './equipment-icons';
import { RoomPeekCard } from './room-peek-card';

export type FloorMapProps = {
  rooms: FloorRoom[];
  day: FloorDay;
  /** 층 크기와 문 */
  layout: FloorLayout;
  when: When;
  orientation: MapOrientation;
  /** 새 날짜를 불러오는 중이라 보이는 상태가 이전 날짜 것일 때 */
  isStale: boolean;
  /** 폰: 방을 누르면 넘어가지 않고 골라진다. 없으면(PC) 누르면 방 보기로 간다. */
  onSelectRoom?: (roomId: string) => void;
  selectedRoomId?: string | null;
};

/** 위에서 본 층 지도. PC는 방을 누르면 방 보기로, 폰은 방이 골라진다. */
export function FloorMap({
  rooms,
  day,
  layout,
  when,
  orientation,
  isStale,
  onSelectRoom,
  selectedRoomId = null,
}: FloorMapProps) {
  const { rects, aspect } = toMapRects(rooms, orientation);
  const doors = toMapDoors(layout.doors, layout, orientation);
  const corridor = corridorSpot(rects);
  // PC(가로 지도)만: 마우스를 올리거나 키보드로 옮긴 방의 작은 카드
  const canPeek = orientation === 'landscape' && !isStale;
  const [peekId, setPeekId] = useState<string | null>(null);
  const peekCardId = useId();
  const peekRoom = canPeek ? rooms.find((room) => room.id === peekId) : undefined;
  const peekRect = peekRoom && rects.find((rect) => rect.id === peekRoom.id);
  const peekHandlers = (roomId: string) =>
    canPeek
      ? {
          onPointerEnter: () => setPeekId(roomId),
          onPointerLeave: () => setPeekId((current) => (current === roomId ? null : current)),
          onFocus: () => setPeekId(roomId),
          onBlur: () => setPeekId((current) => (current === roomId ? null : current)),
        }
      : {};

  return (
    <div
      className="relative w-full overflow-hidden rounded-md bg-rule"
      style={{ aspectRatio: aspect }}
      aria-busy={isStale}
    >
      {rooms.map((room) => {
        const rect = rects.find((r) => r.id === room.id);
        if (!rect) return null;
        const status = roomStatusAt(room, day, when.hour);
        // 칸을 사방 1px씩 넓혀 이웃 방의 벽(2px)이 두 겹이 아니라 한 겹으로 겹치게 한다
        const style = {
          left: `calc(${rect.left}% - 1px)`,
          top: `calc(${rect.top}% - 1px)`,
          width: `calc(${rect.width}% + 2px)`,
          height: `calc(${rect.height}% + 2px)`,
        };
        const className = cn(
          'absolute flex flex-col items-start gap-1 overflow-hidden border-2 border-ink/85 p-2 text-left lg:gap-1.5 lg:p-3.5',
          CELL_STYLE[status],
        );
        const label = roomLabel(room, status);
        const isSelected = room.id === selectedRoomId;
        const body = <RoomCellBody room={room} status={status} isSelected={isSelected} />;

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
        if (onSelectRoom) {
          return (
            <button
              key={room.id}
              type="button"
              aria-label={label}
              aria-pressed={isSelected}
              onClick={() => onSelectRoom(room.id)}
              className={cn(
                className,
                'focus-visible:z-10 focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-ink',
              )}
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
            aria-describedby={peekRoom?.id === room.id ? peekCardId : undefined}
            {...peekHandlers(room.id)}
            className={cn(
              className,
              'focus-visible:z-10 focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-ink',
            )}
            style={style}
          >
            {body}
          </Link>
        );
      })}
      {corridor && (
        <span
          className="pointer-events-none absolute -translate-1/2 text-caption font-medium tracking-[0.4em] text-ink-muted"
          style={{ left: `${corridor.left}%`, top: `${corridor.top}%` }}
        >
          복도
        </span>
      )}
      {peekRoom && peekRect && (
        <RoomPeekCard
          id={peekCardId}
          room={peekRoom}
          rect={peekRect}
          day={day}
          hour={when.hour}
          status={roomStatusAt(peekRoom, day, when.hour)}
        />
      )}
      {doors.map((door) => (
        <DoorGap key={`${door.kind}-${door.x}-${door.y}`} door={door} />
      ))}
      {/* 바깥 벽은 칸 위에 한 겹 더 그린다. 둥근 모서리 밖으로 칸이 나가지 않게 지도는 잘라낸다 */}
      <span
        aria-hidden
        className="pointer-events-none absolute inset-0 z-20 rounded-md border-4 border-ink/85"
      />
      {doors
        .filter((door) => door.kind === 'entrance')
        .map((door) => (
          <EntranceMark key={`mark-${door.x}-${door.y}`} door={door} />
        ))}
    </div>
  );
}

function RoomCellBody({
  room,
  status,
  isSelected,
}: {
  room: FloorRoom;
  status: RoomStatus;
  isSelected: boolean;
}) {
  const isBooked = status === 'booked';
  return (
    <>
      <span
        className={cn(
          'text-sub leading-tight font-bold lg:text-figure',
          isBooked && 'text-ink-muted',
        )}
      >
        {room.name}
      </span>
      <span
        className={cn(
          'flex flex-wrap items-center gap-x-1.5 gap-y-1',
          isBooked ? 'text-ink-muted' : 'text-ink-sub',
        )}
      >
        <EquipmentIcons equipment={room.equipment} />
        <span className="text-caption">{room.capacity}명</span>
      </span>
      <span className="mt-auto">
        <StatusBadge
          status={status}
          className="lg:h-6.5 lg:px-2 lg:text-caption lg:[&_svg]:size-3.5"
        />
      </span>
      {status === 'inquiry' && (
        <span
          aria-hidden
          className="pointer-events-none absolute inset-1.5 border-[1.5px] border-dashed border-field-border"
        />
      )}
      {isSelected && (
        <>
          <span aria-hidden className="pointer-events-none absolute inset-0 border-3 border-ink" />
          <span
            aria-hidden
            className="absolute top-1.5 right-1.5 flex size-5 items-center justify-center rounded-full bg-ink text-on-ink"
          >
            <Check className="size-3.5" strokeWidth={3} />
          </span>
        </>
      )}
    </>
  );
}

/** 벽에 난 문: 벽 위에 바닥색(입구는 바깥 흰색)을 덮어 틈을 낸다 */
function DoorGap({ door }: { door: MapDoor }) {
  const isEntrance = door.kind === 'entrance';
  const half = isEntrance ? 6 : 3;
  const style =
    door.along === 'horizontal'
      ? {
          left: `${door.x}%`,
          width: `${door.length}%`,
          top: `calc(${door.y}% - ${half}px)`,
          height: half * 2,
        }
      : {
          top: `${door.y}%`,
          height: `${door.length}%`,
          left: `calc(${door.x}% - ${half}px)`,
          width: half * 2,
        };
  return (
    <span
      aria-hidden
      className={cn('pointer-events-none absolute', isEntrance ? 'z-30 bg-paper' : 'z-10 bg-rule')}
      style={style}
    />
  );
}

/** 입구 표시: 빨간 점과 "입구" 글자를 입구 안쪽에 */
function EntranceMark({ door }: { door: MapDoor }) {
  const center = door.length / 2;
  const style =
    door.along === 'horizontal'
      ? {
          left: `${door.x + center}%`,
          ...(door.y > 50 ? { bottom: 10 } : { top: 10 }),
          transform: 'translateX(-50%)',
        }
      : {
          top: `${door.y + center}%`,
          ...(door.x > 50 ? { right: 12 } : { left: 12 }),
          transform: 'translateY(-50%)',
        };
  return (
    <span
      className="pointer-events-none absolute z-30 flex items-center gap-1 text-caption font-semibold"
      style={style}
    >
      <span aria-hidden className="size-2 rounded-full bg-danger" />
      입구
    </span>
  );
}

const CELL_STYLE: Record<RoomStatus, string> = {
  free: 'bg-card',
  held: 'bg-status-held-bg',
  // 예약된 방은 바닥에 빗금
  booked:
    'bg-surface bg-[repeating-linear-gradient(135deg,var(--color-status-busy-bg)_0_6px,var(--color-rule)_6px_12px)]',
  inquiry: 'bg-card',
};

/** 스크린리더가 읽는 이름: "관현악 A, 예약 가능, 업라이트 피아노, 보면대 6개, 최대 6명, 1시간 12,000원" */
function roomLabel(room: FloorRoom, status: RoomStatus): string {
  const instruments = equipmentIcons(room.equipment).map((i) => i.label);
  const price = room.bookingMode === 'instant' ? [`1시간 ${formatWon(room.hourlyRate)}`] : [];
  return [
    room.name,
    STATUS_LABEL[status],
    ...instruments,
    `최대 ${room.capacity}명`,
    ...price,
  ].join(', ');
}
