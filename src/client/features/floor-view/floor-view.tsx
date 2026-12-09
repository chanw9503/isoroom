import { Moon } from 'lucide-react';

import { useIsDesktop } from '@client/shared/hooks/use-is-desktop';

import { FloorMap } from './components/floor-map';
import { FloorViewError } from './components/floor-view-error';
import { FloorViewSkeleton } from './components/floor-view-skeleton';
import { MapLegend } from './components/map-legend';
import { RoomBookingBar } from './components/room-booking-bar';
import { WhenSheet } from './components/when-sheet';
import { FloorViewDesktop } from './floor-view-desktop';
import { FloorViewMobile } from './floor-view-mobile';
import { useFloorView } from './hooks/use-floor-view';
import type { When } from './types';
import { countFreeRooms, roomStatusAt } from './utils/room-status';

export type FloorViewProps = {
  when: When;
  onWhenChange: (when: When) => void;
  /** 폰 층 지도에서 고른 방 (주소의 `room`). PC는 쓰지 않는다 */
  selectedRoomId: string | null;
  onSelectRoom: (roomId: string) => void;
  /** 오늘 영업이 끝나 기본값이 내일로 넘어갔을 때 이유 한 줄을 보여준다 */
  showClosedNote?: boolean;
};

/** 층 보기: 날짜·시간 버튼과 2D 층 지도 (ADR 25). 데이터와 계산은 여기, 배치는 틀 파일. */
export function FloorView({
  when,
  onWhenChange,
  selectedRoomId,
  onSelectRoom,
  showClosedNote = false,
}: FloorViewProps) {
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

  const heading = (
    <div className="flex flex-col gap-0.5">
      <h2 className="text-figure font-bold lg:text-page-title">어느 방에서 연습할까요?</h2>
      <p className="text-small text-ink-sub">빈 방을 누르면 바로 예약할 수 있어요</p>
    </div>
  );

  let summary = null;
  let map;
  let bookingBar = null;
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
        {...(isDesktop ? {} : { onSelectRoom, selectedRoomId })}
      />
    );
    // 고른 방은 새 날짜를 불러오는 동안(이전 날짜 상태)에는 보여주지 않는다
    const selected = floor.isPlaceholderData
      ? undefined
      : rooms.find((room) => room.id === selectedRoomId);
    bookingBar = (
      <RoomBookingBar
        room={selected ?? null}
        status={selected ? roomStatusAt(selected, day, when.hour) : null}
        day={day}
        when={when}
      />
    );
  } else if (floor.isError) {
    map = <FloorViewError onRetry={() => void floor.refetch()} />;
  } else {
    map = <FloorViewSkeleton orientation={orientation} />;
  }

  if (isDesktop) {
    return (
      <FloorViewDesktop heading={heading} whenButton={whenButton} summary={summary} map={map} />
    );
  }
  return (
    <FloorViewMobile
      heading={heading}
      whenButton={whenButton}
      summary={summary}
      map={map}
      bookingBar={bookingBar}
    />
  );
}
