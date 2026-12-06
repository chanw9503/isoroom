import type { ReactNode } from 'react';

export type FloorViewDesktopProps = { whenButton: ReactNode; summary: ReactNode; map: ReactNode };

/** PC 틀: 위 한 줄에 날짜·시간 버튼과 빈 방 수, 아래 큰 가로 지도 (배치만) */
export function FloorViewDesktop({ whenButton, summary, map }: FloorViewDesktopProps) {
  return (
    <div className="flex flex-col gap-5">
      <div className="flex items-center gap-6">
        <div className="shrink-0">{whenButton}</div>
        <div className="flex-1">{summary}</div>
      </div>
      {map}
      <p className="text-center text-small text-ink-sub">
        방을 누르면 사진과 빈 시간을 볼 수 있어요
      </p>
    </div>
  );
}
