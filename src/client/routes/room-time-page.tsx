import { getRouteApi, Link, useNavigate } from '@tanstack/react-router';
import { ChevronLeft } from 'lucide-react';

import type { KstDate } from '@shared/time/kst';

import { SiteHeader } from '../shared/components/site-header';
import { buttonVariants } from '../shared/ui/button';
import { TimePicker } from '../features/booking-flow/components/time-picker';
import type { HourRange } from '../features/booking-flow/types';
import { parseRangeSearch } from '../features/booking-flow/utils/range';
import { STUDIO_NAME } from '../features/floor-view/constants';
import { parseWhenSearch } from '../features/floor-view/utils/when';
import { HourNoticeCard } from '../features/room-view/components/hour-notice-card';
import { RoomVisual } from '../features/room-view/components/room-visual';
import { RoomFacts } from '../features/room-view/components/room-facts';
import { RoomNotFound } from '../features/room-view/components/room-not-found';
import { useHourNotice } from '../features/room-view/hooks/use-hour-notice';
import { useRoom } from '../features/room-view/hooks/use-room';
import { RoomViewDesktop } from '../features/room-view/room-view-desktop';
import { useClock } from '../shared/hooks/use-clock';
import { useIsDesktop } from '../shared/hooks/use-is-desktop';
import { RoomPageSkeleton } from './room-page-skeleton';

const timeRoute = getRouteApi('/rooms/$roomId/time');

/**
 * 시간 고르기 (시안 2-2, PC는 2-5A의 오른쪽 패널). 고른 시간은 주소(`?date=&from=&to=`)에 남는다.
 * 주소 값이 고를 수 없는 값이면 고르지 않은 상태로 연다 (판정은 서버).
 */
export function RoomTimePage() {
  const { roomId } = timeRoute.useParams();
  const search = timeRoute.useSearch();
  const clock = useClock();
  const isDesktop = useIsDesktop();
  const navigate = useNavigate();
  const date = parseWhenSearch({ date: search.date, hour: search.from ?? 10 }, clock).date;
  const range = search.date === date ? parseRangeSearch(search, clock) : null;
  const { room, isMissing, isError, refetch } = useRoom(roomId);
  // PC는 3D 옆 패널에서 시간을 고른다. 고른(또는 넘어온) 시간이 찬 칸이면 3D에 안내와 사람
  const notice = useHourNotice(roomId, date, range?.from ?? search.from ?? null);

  if (isMissing) return <RoomNotFound />;

  const backSearch = { date, hour: range?.from ?? search.from };
  const back = isDesktop ? (
    <Link
      to="/rooms"
      search={backSearch}
      className="inline-flex h-touch-min items-center gap-1 self-start text-sub font-medium text-ink-sub"
    >
      <ChevronLeft aria-hidden className="size-4.5" />층 지도
    </Link>
  ) : (
    <Link
      to="/rooms/$roomId"
      params={{ roomId }}
      search={backSearch}
      aria-label="방 보기로"
      className={buttonVariants({ variant: 'ghost', size: 'icon', className: 'text-ink' })}
    >
      <ChevronLeft aria-hidden className="size-5.5" />
    </Link>
  );
  if (!room) {
    return <RoomPageSkeleton isError={isError} onRetry={refetch} variant="step" back={back} />;
  }

  function select(nextDate: KstDate, next: HourRange | null) {
    void navigate({
      to: '/rooms/$roomId/time',
      params: { roomId },
      search: next ? { date: nextDate, from: next.from, to: next.to } : { date: nextDate },
      replace: true,
    });
  }

  function handleNext(next: HourRange) {
    const isInquiry = room?.bookingMode === 'inquiry';
    void navigate({
      to: isInquiry ? '/rooms/$roomId/inquiry' : '/rooms/$roomId/info',
      params: { roomId },
      search: { date, from: next.from, to: next.to },
    });
  }

  const picker = (
    <TimePicker
      room={room}
      date={date}
      range={range}
      onDateChange={(next) => select(next, null)}
      onRangeChange={(next) => select(date, next)}
      onNext={handleNext}
      headingLevel={isDesktop ? 'h2' : 'h1'}
    />
  );

  if (isDesktop) {
    return (
      <RoomViewDesktop
        header={<SiteHeader studioName={STUDIO_NAME} />}
        back={back}
        photo={
          <RoomVisual
            room={room}
            className="h-[440px] rounded-xl"
            isOccupied={notice !== null}
            overlay={notice && <HourNoticeCard roomId={roomId} date={date} notice={notice} />}
          />
        }
        facts={<RoomFacts room={room} />}
        panel={picker}
      />
    );
  }

  return (
    <div className="flex min-h-dvh flex-col">
      <div className="flex h-13 items-center justify-between pr-4 pl-1">
        {back}
        <span className="text-sub font-medium text-ink-sub">{room.name}</span>
      </div>
      <main className="flex flex-1 flex-col px-5 pt-2">{picker}</main>
    </div>
  );
}
