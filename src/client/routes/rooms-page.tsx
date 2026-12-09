import { getRouteApi, Link, useNavigate } from '@tanstack/react-router';
import { ReceiptText } from 'lucide-react';
import { useEffect } from 'react';

import { STUDIO_NAME } from '../features/floor-view/constants';
import { FloorView } from '../features/floor-view/floor-view';
import type { FloorViewMode, When } from '../features/floor-view/types';
import { isTodayOver, parseWhenSearch } from '../features/floor-view/utils/when';
import { Directions } from '../features/studio-intro/components/directions';
import { HowToBook } from '../features/studio-intro/components/how-to-book';
import { StudioIntro } from '../features/studio-intro/components/studio-intro';
import { SiteFooter } from '../shared/components/site-footer';
import { StudioMark } from '../shared/components/studio-mark';
import { useClock } from '../shared/hooks/use-clock';
import { preloadSceneWhenIdle } from '../three/preload-scene';

const roomsRoute = getRouteApi('/rooms');

/**
 * 예약 목록 (ADR 39·40). 위에서부터 업체 소개 → 날짜·시간과 사진 목록(또는 층 지도) → 이용 방법·찾아오는 길.
 * 고른 날짜·시간과 보기 방식은 주소(`/rooms?date=&hour=&view=map`)에 남는다.
 */
export function RoomsPage() {
  const clock = useClock();
  const search = roomsRoute.useSearch();
  const navigate = useNavigate();
  const when = parseWhenSearch(search, clock);
  // 주소에 날짜 없이 들어왔는데 오늘 칸이 다 지나서 내일로 넘어간 경우만 알린다
  const showClosedNote = search.date === undefined && isTodayOver(clock);
  const view: FloorViewMode = search.view ?? 'photo';

  // 방을 누르면 3D가 바로 뜨게, 층 지도가 다 뜬 뒤 쉬는 틈에 3D 코드를 받아 둔다
  useEffect(() => preloadSceneWhenIdle(), []);

  // 날짜·시간을 바꾸면 고른 방은 풀린다 (그 시간엔 비어 있지 않을 수 있어서). 보기 방식은 그대로
  function handleWhenChange(next: When) {
    void navigate({
      to: '/rooms',
      search: { date: next.date, hour: next.hour, view: search.view },
    });
  }

  // 보기 방식은 주소에 남긴다 (새로고침해도 그대로). 날짜·시간과 고른 방은 그대로 둔다
  function handleViewChange(next: FloorViewMode) {
    void navigate({
      from: '/rooms',
      to: '/rooms',
      search: (prev) => ({ ...prev, view: next === 'map' ? 'map' : undefined }),
      replace: true,
      resetScroll: false,
    });
  }

  // 폰에서 방을 고르면 주소에만 남기고(새로고침해도 그대로) 화면은 넘어가지 않는다
  function handleSelectRoom(roomId: string) {
    void navigate({
      from: '/rooms',
      to: '/rooms',
      // 이전 주소 값에 고른 방만 더한다 (날짜 없이 들어온 밤의 "내일 기준" 안내가 남게)
      search: (prev) => ({ ...prev, room: roomId }),
      replace: true,
      resetScroll: false,
    });
  }

  return (
    <>
      <header className="border-b border-rule">
        <div className="mx-auto flex h-13 max-w-md items-center gap-2 px-4 lg:max-w-6xl lg:px-10">
          <StudioMark />
          <span className="text-section font-bold">{STUDIO_NAME}</span>
          <MyBookingsLink />
        </div>
      </header>
      <main className="mx-auto flex max-w-md flex-col gap-6 px-4 pt-4 pb-10 lg:max-w-6xl lg:gap-8 lg:px-10 lg:pt-8">
        <StudioIntro name={STUDIO_NAME} />
        <FloorView
          when={when}
          onWhenChange={handleWhenChange}
          view={view}
          onViewChange={handleViewChange}
          selectedRoomId={search.room ?? null}
          onSelectRoom={handleSelectRoom}
          showClosedNote={showClosedNote}
        />
        <div className="-mx-4 flex flex-col gap-8 border-t-8 border-surface px-4 pt-6 lg:mx-0 lg:grid lg:grid-cols-2 lg:gap-12 lg:border-t lg:border-rule lg:px-0 lg:pt-8">
          <HowToBook />
          <Directions />
        </div>
      </main>
      <SiteFooter studioName={STUDIO_NAME} />
    </>
  );
}

/** 머리말 오른쪽 "내 예약" (시안 1-5) */
function MyBookingsLink() {
  return (
    <Link
      to="/my"
      className="ml-auto inline-flex h-touch-min items-center gap-1.5 rounded-full px-3 text-small font-semibold text-ink-sub hover:bg-surface hover:text-ink lg:border lg:border-control-border lg:px-4 lg:text-ink"
    >
      <ReceiptText aria-hidden className="size-4" />내 예약
    </Link>
  );
}
