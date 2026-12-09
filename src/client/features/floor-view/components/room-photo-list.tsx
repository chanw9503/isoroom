import { Link } from '@tanstack/react-router';
import { ChevronRight } from 'lucide-react';

import { STATUS_LABEL } from '@client/shared/components/status-badge';
import { cn } from '@client/shared/lib/cn';
import { hourLabel } from '@client/shared/lib/kst-format';
import { formatWon } from '@client/shared/lib/money';
import { PHOTO_SIZE, photoSrcSet, roomPhotos } from '@client/shared/lib/room-photos';
import { buttonVariants } from '@client/shared/ui/button';

import type { FloorDay, FloorRoom, RoomStatus, When } from '../types';
import { freeRunFrom } from '../utils/free-run';
import { roomStatusAt } from '../utils/room-status';

/** 사진 폭: 폰은 화면 폭, PC는 3열 중 한 칸 */
const LIST_PHOTO_SIZES = '(min-width: 1024px) 360px, 100vw';

const STATUS_INK: Record<RoomStatus, string> = {
  free: 'text-status-open-ink',
  held: 'text-status-held-ink',
  booked: 'text-status-busy-ink',
  inquiry: 'text-ink-sub',
};

export type RoomPhotoListProps = {
  rooms: FloorRoom[];
  day: FloorDay;
  when: When;
  /** 새 날짜를 불러오는 동안(이전 날짜 상태) 예약 버튼을 막는다 */
  isStale: boolean;
};

/**
 * 사진 목록 보기 (ADR 39): 방마다 대표 사진, 고른 시간 상태, 장비·인원, 1시간 가격, 예약 버튼.
 * 카드 상자 없이 얇은 선으로 나누고(평면 리스트), PC는 3열로 놓는다.
 */
export function RoomPhotoList({ rooms, day, when, isStale }: RoomPhotoListProps) {
  return (
    <ul
      aria-label="방 목록"
      aria-busy={isStale}
      className="flex flex-col lg:grid lg:grid-cols-3 lg:gap-x-6 lg:gap-y-10"
    >
      {rooms.map((room, index) => (
        <RoomPhotoItem
          key={room.id}
          room={room}
          status={roomStatusAt(room, day, when.hour)}
          day={day}
          when={when}
          isStale={isStale}
          isFirst={index === 0}
        />
      ))}
    </ul>
  );
}

function RoomPhotoItem({
  room,
  status,
  day,
  when,
  isStale,
  isFirst,
}: {
  room: FloorRoom;
  status: RoomStatus;
  day: FloorDay;
  when: When;
  isStale: boolean;
  isFirst: boolean;
}) {
  const photo = room.coverPhoto ?? roomPhotos(room.id)[0] ?? null;
  const run = status === 'free' ? freeRunFrom(day, room.id, when.hour) : null;
  const isBlocked = status === 'held' || status === 'booked';
  const statusText = status === 'free' ? `${when.hour}시 비어 있음` : STATUS_LABEL[status];
  const details = [...room.equipment, `최대 ${room.capacity}명`].join(' · ');
  const action =
    status === 'inquiry'
      ? { short: '문의하기', label: '대관 문의하기', from: when.hour as number | undefined }
      : run
        ? {
            short: '예약',
            label: `${hourLabel(when.hour)}부터 예약하기`,
            from: when.hour as number | undefined,
          }
        : { short: '다른 시간', label: '다른 시간 고르기', from: undefined };

  return (
    <li className="flex flex-col gap-3 border-t border-rule py-5 first:border-t-0 first:pt-0 lg:border-t-0 lg:py-0">
      <Link
        to="/rooms/$roomId"
        params={{ roomId: room.id }}
        search={{ date: when.date, hour: when.hour }}
        aria-label={`${room.name} 방 보기`}
        className="flex flex-col gap-3 rounded-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
      >
        {photo && (
          <div className="relative overflow-hidden rounded-sm bg-surface">
            <img
              src={photo.src}
              srcSet={photoSrcSet(photo.src)}
              sizes={LIST_PHOTO_SIZES}
              alt={photo.alt}
              width={PHOTO_SIZE.width}
              height={PHOTO_SIZE.height}
              loading={isFirst ? 'eager' : 'lazy'}
              decoding="async"
              className={cn(
                'aspect-3/2 w-full object-cover lg:aspect-4/3',
                isBlocked && 'opacity-70 grayscale',
              )}
            />
            {photo.isSample && (
              <span className="absolute top-2 left-2 rounded-sm bg-ink/70 px-2 py-0.5 text-caption font-medium text-on-ink">
                예시 이미지
              </span>
            )}
          </div>
        )}
        <div className="flex items-baseline justify-between gap-2">
          <h3 className={cn('text-section font-bold', isBlocked && 'text-ink-sub')}>{room.name}</h3>
          <span
            className={cn(
              'flex shrink-0 items-center gap-1.5 text-small font-bold',
              STATUS_INK[status],
            )}
          >
            {status === 'free' && (
              <span aria-hidden className="size-2 rounded-full bg-status-open-ink" />
            )}
            {statusText}
          </span>
        </div>
      </Link>
      <div className="-mt-2 flex flex-col gap-0.5 text-small text-ink-sub">
        <p>{details}</p>
        {run && <p>{hourLabel(run.to)}까지 비어 있어요</p>}
      </div>
      <div className="flex items-center justify-between gap-3">
        <p className="text-sub">
          <strong className="font-bold">{formatWon(room.hourlyRate)}</strong>
          <span className="text-small text-ink-sub"> / 1시간</span>
        </p>
        <Link
          to="/rooms/$roomId/time"
          params={{ roomId: room.id }}
          search={{ date: when.date, from: action.from }}
          disabled={isStale}
          aria-label={`${room.name} ${action.label}`}
          className={cn(
            buttonVariants({
              variant: run || status === 'inquiry' ? 'default' : 'outline',
              size: 'sm',
            }),
            'min-w-24 rounded-sm',
            isStale && 'pointer-events-none opacity-60',
          )}
        >
          {action.short}
          <ChevronRight aria-hidden />
        </Link>
      </div>
    </li>
  );
}
