import type { ReactNode } from 'react';

export type RoomViewDesktopProps = {
  header: ReactNode;
  back: ReactNode;
  photo: ReactNode;
  facts: ReactNode;
  /** 오른쪽 예약 패널: 지금 단계 (시간 고르기 → 예약자 정보) */
  panel: ReactNode;
};

/** PC 방 보기 틀 (시안 2-5A): 왼쪽 사진·방 정보, 오른쪽 예약 패널 (배치만) */
export function RoomViewDesktop({ header, back, photo, facts, panel }: RoomViewDesktopProps) {
  return (
    <div className="flex min-h-dvh flex-col">
      {header}
      <div className="mx-auto flex w-full max-w-[1440px] flex-1">
        <main className="flex min-w-0 flex-1 flex-col gap-5 pt-2 pr-12 pb-8 pl-10">
          {back}
          {photo}
          {facts}
        </main>
        <aside
          aria-label="예약"
          className="sticky top-0 flex h-[calc(100dvh-4rem)] w-[480px] shrink-0 flex-col overflow-y-auto border-l border-rule px-8 pt-5 pb-7 [--spacing-time-row:36px]"
        >
          {panel}
        </aside>
      </div>
    </div>
  );
}
