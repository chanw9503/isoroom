import { getRouteApi, Link, useNavigate } from '@tanstack/react-router';
import { ChevronLeft } from 'lucide-react';
import { useEffect } from 'react';

import { SiteHeader } from '../shared/components/site-header';
import { buttonVariants } from '../shared/ui/button';
import { CustomerGate } from '../features/auth/components/customer-gate';
import { ChosenTime } from '../features/booking-flow/components/chosen-time';
import { useBookingFlowStore } from '../features/booking-flow/stores/booking-flow-store';
import { InquiryPanel } from '../features/booking-flow/components/inquiry-panel';
import { meetsMinHours, parseRangeSearch } from '../features/booking-flow/utils/range';
import { STUDIO_NAME } from '../features/floor-view/constants';
import { parseWhenSearch } from '../features/floor-view/utils/when';
import { RoomVisual } from '../features/room-view/components/room-visual';
import { RoomFacts } from '../features/room-view/components/room-facts';
import { RoomNotFound } from '../features/room-view/components/room-not-found';
import { useRoom } from '../features/room-view/hooks/use-room';
import { RoomViewDesktop } from '../features/room-view/room-view-desktop';
import { useClock } from '../shared/hooks/use-clock';
import { useIsDesktop } from '../shared/hooks/use-is-desktop';
import { RoomPageSkeleton } from './room-page-skeleton';

const inquiryRoute = getRouteApi('/rooms/$roomId/inquiry');

/**
 * 아트홀 문의 (시안 3-1·3-2, PC는 방 보기 오른쪽 패널). 고른 시간은 주소(`?date=&from=&to=`)에서 읽는다.
 * 바로 예약하는 방이면 방 보기로, 고를 수 없거나 짧은 시간이면 시간 고르기로 돌려보낸다 (판정은 서버).
 */
export function RoomInquiryPage() {
  const { roomId } = inquiryRoute.useParams();
  const search = inquiryRoute.useSearch();
  const clock = useClock();
  const isDesktop = useIsDesktop();
  const navigate = useNavigate();
  const clearDrafts = useBookingFlowStore((state) => state.clearDrafts);
  const date = parseWhenSearch({ date: search.date, hour: search.from ?? 10 }, clock).date;
  const range = search.date === date ? parseRangeSearch(search, clock) : null;
  const { room, isMissing, isError, refetch } = useRoom(roomId);
  const isInstantRoom = room?.bookingMode === 'instant';
  const canAsk =
    range !== null && room?.bookingMode === 'inquiry' && meetsMinHours(range, room.bookingMode);
  const goBackTo = room === undefined || canAsk ? null : isInstantRoom ? 'room' : 'time';

  useEffect(() => {
    if (goBackTo === 'room') {
      void navigate({ to: '/rooms/$roomId', params: { roomId }, search: { date }, replace: true });
    } else if (goBackTo === 'time') {
      void navigate({
        to: '/rooms/$roomId/time',
        params: { roomId },
        search: { date },
        replace: true,
      });
    }
  }, [goBackTo, navigate, roomId, date]);

  if (isMissing) return <RoomNotFound />;
  // 불러오는 동안에도 돌아갈 수 있게 먼저 만든다
  const timeSearch = range ? { date, from: range.from, to: range.to } : { date };
  const back = (
    <Link
      to="/rooms/$roomId/time"
      params={{ roomId }}
      search={timeSearch}
      aria-label="시간 고르기로"
      className={
        isDesktop
          ? 'inline-flex h-touch-min items-center gap-1 self-start text-sub font-medium text-ink-sub'
          : buttonVariants({ variant: 'ghost', size: 'icon', className: 'text-ink' })
      }
    >
      <ChevronLeft aria-hidden className={isDesktop ? 'size-4.5' : 'size-5.5'} />
      {isDesktop && '시간 고르기'}
    </Link>
  );
  if (!room || !range || !canAsk)
    return <RoomPageSkeleton isError={isError} onRetry={refetch} variant="step" back={back} />;

  const headingLevel = isDesktop ? 'h2' : 'h1';
  // 문의도 로그인한 손님만 (ADR 38)
  const form = (
    <CustomerGate
      purpose="문의"
      headingLevel={headingLevel}
      onSignedOut={clearDrafts}
      summary={<ChosenTime room={room} date={date} range={range} kind="inquiry" />}
    >
      {({ me, account }) => (
        <InquiryPanel
          room={room}
          date={date}
          range={range}
          headingLevel={headingLevel}
          me={me}
          account={account}
        />
      )}
    </CustomerGate>
  );

  if (isDesktop) {
    return (
      <RoomViewDesktop
        header={<SiteHeader studioName={STUDIO_NAME} />}
        back={back}
        photo={<RoomVisual room={room} className="h-[440px] rounded-xl" />}
        facts={<RoomFacts room={room} />}
        panel={form}
      />
    );
  }

  return (
    <div className="flex min-h-dvh flex-col">
      <div className="flex h-13 items-center justify-between pr-4 pl-1">
        {back}
        <span className="text-sub font-medium text-ink-sub">{room.name} 문의</span>
      </div>
      <main className="flex flex-1 flex-col px-5 pt-2">{form}</main>
    </div>
  );
}
