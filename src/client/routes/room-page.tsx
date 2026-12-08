import { getRouteApi, Link, Navigate, useNavigate } from '@tanstack/react-router';
import { useQuery } from '@tanstack/react-query';
import { ChevronLeft } from 'lucide-react';

import { availabilityQueries } from '../api/queries/availability-queries';
import { buttonVariants } from '../shared/ui/button';
import { cn } from '../shared/lib/cn';
import { parseWhenSearch } from '../features/floor-view/utils/when';
import { FreeHourPills } from '../features/room-view/components/free-hour-pills';
import { HourNoticeCard } from '../features/room-view/components/hour-notice-card';
import { RoomVisual } from '../features/room-view/components/room-visual';
import { RoomFacts } from '../features/room-view/components/room-facts';
import { RoomNotFound } from '../features/room-view/components/room-not-found';
import { useHourNotice } from '../features/room-view/hooks/use-hour-notice';
import { useRoom } from '../features/room-view/hooks/use-room';
import { RoomViewMobile } from '../features/room-view/room-view-mobile';
import { useClock } from '../shared/hooks/use-clock';
import { useIsDesktop } from '../shared/hooks/use-is-desktop';
import { dateLabel } from '../shared/lib/kst-format';
import { roomHourCells } from '../shared/lib/room-day';
import { RoomPageSkeleton } from './room-page-skeleton';

const roomRoute = getRouteApi('/rooms/$roomId');

/**
 * 방 보기 (시안 2-1). 층 지도에서 고른 날짜·시간(`?date=&hour=`)을 이어받는다.
 * PC는 방 보기와 시간 고르기를 한 화면(시안 2-5A)에 두므로 시간 고르기 주소로 바로 간다.
 */
export function RoomPage() {
  const { roomId } = roomRoute.useParams();
  const search = roomRoute.useSearch();
  const clock = useClock();
  const isDesktop = useIsDesktop();
  const navigate = useNavigate();
  const when = parseWhenSearch(search, clock);
  const { room, isMissing, isError, refetch } = useRoom(roomId);
  const day = useQuery(availabilityQueries.byDate(when.date));
  const notice = useHourNotice(roomId, when.date, when.hour);

  if (isDesktop) {
    return (
      <Navigate
        to="/rooms/$roomId/time"
        params={{ roomId }}
        search={{ date: when.date, from: when.hour }}
        replace
      />
    );
  }
  if (isMissing) return <RoomNotFound />;
  if (!room) return <RoomPageSkeleton isError={isError} onRetry={refetch} />;

  const isInquiry = room.bookingMode === 'inquiry';
  const freeHours = day.data
    ? roomHourCells(day.data, room.id, when.date, clock)
        .filter((cell) => cell.state === 'free' && cell.hour >= when.hour)
        .map((cell) => cell.hour)
    : null;
  const freeLabel = `${dateLabel(when.date)} 비어 있는 시간`;

  return (
    <RoomViewMobile
      back={
        <Link
          to="/"
          search={{ date: when.date, hour: when.hour }}
          aria-label="층 지도로"
          className={cn(
            buttonVariants({ variant: 'outline', size: 'icon' }),
            'rounded-full bg-card/95 shadow-sm',
          )}
        >
          <ChevronLeft aria-hidden className="size-5.5" />
        </Link>
      }
      photo={
        <RoomVisual
          room={room}
          className="h-72"
          isOccupied={notice !== null}
          overlay={notice && <HourNoticeCard roomId={roomId} date={when.date} notice={notice} />}
        />
      }
      facts={<RoomFacts room={room} />}
      freeHours={
        <section className="flex flex-col gap-3">
          <div className="flex items-baseline justify-between">
            <h2 className="text-section font-semibold">비어 있는 시간</h2>
            <span className="text-small text-ink-sub">{dateLabel(when.date)}</span>
          </div>
          {freeHours ? (
            <FreeHourPills
              label={freeLabel}
              hours={freeHours}
              onSelect={(hour) =>
                void navigate({
                  to: '/rooms/$roomId/time',
                  params: { roomId },
                  search: { date: when.date, from: hour },
                })
              }
            />
          ) : (
            <div aria-hidden className="h-touch-min animate-pulse rounded-full bg-surface" />
          )}
        </section>
      }
      cta={
        <Link
          to="/rooms/$roomId/time"
          params={{ roomId }}
          search={{ date: when.date, from: when.hour }}
          className={buttonVariants({ size: 'cta' })}
        >
          {isInquiry ? '대관 문의하기' : '시간 고르기'}
        </Link>
      }
    />
  );
}
