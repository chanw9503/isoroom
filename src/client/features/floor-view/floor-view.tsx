import { Moon } from 'lucide-react';

import { useIsDesktop } from '@client/shared/hooks/use-is-desktop';

import { FloorMap } from './components/floor-map';
import { FloorViewError } from './components/floor-view-error';
import { FloorViewSkeleton } from './components/floor-view-skeleton';
import { MapLegend } from './components/map-legend';
import { WhenSheet } from './components/when-sheet';
import { FloorViewDesktop } from './floor-view-desktop';
import { FloorViewMobile } from './floor-view-mobile';
import { useFloorView } from './hooks/use-floor-view';
import type { When } from './types';
import { countFreeRooms } from './utils/room-status';

export type FloorViewProps = {
  when: When;
  onWhenChange: (when: When) => void;
  /** 오늘 영업이 끝나 기본값이 내일로 넘어갔을 때 이유 한 줄을 보여준다 */
  showClosedNote?: boolean;
};

/** 층 보기: 날짜·시간 버튼과 2D 층 지도 (ADR 25). 데이터와 계산은 여기, 배치는 틀 파일. */
export function FloorView({ when, onWhenChange, showClosedNote = false }: FloorViewProps) {
  const isDesktop = useIsDesktop();
  const orientation = isDesktop ? 'landscape' : 'portrait';
  const floor = useFloorView(when.date);

  const whenButton = (
    <div className="flex flex-col gap-2">
      <WhenSheet when={when} onChange={onWhenChange} isDesktop={isDesktop} />
      {showClosedNote && (
        <p className="flex items-center gap-1.5 text-caption text-ink-muted">
          <Moon aria-hidden className="size-3.5" />
          오늘 예약은 마감돼서 내일 기준으로 보여 드려요
        </p>
      )}
    </div>
  );

  let summary = null;
  let map;
  if (floor.data) {
    const { rooms, day, floor: layout } = floor.data;
    const instantCount = rooms.filter((r) => r.bookingMode === 'instant').length;
    summary = (
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sub">
          <strong className="font-bold">빈 방 {countFreeRooms(rooms, day, when.hour)}개</strong>
          <span className="font-medium text-ink-sub"> / {instantCount}개</span>
        </p>
        <MapLegend />
      </div>
    );
    map = (
      <FloorMap
        rooms={rooms}
        day={day}
        layout={layout}
        when={when}
        orientation={orientation}
        isStale={floor.isPlaceholderData}
      />
    );
  } else if (floor.isError) {
    map = <FloorViewError onRetry={() => void floor.refetch()} />;
  } else {
    map = <FloorViewSkeleton orientation={orientation} />;
  }

  const Frame = isDesktop ? FloorViewDesktop : FloorViewMobile;
  return <Frame whenButton={whenButton} summary={summary} map={map} />;
}
