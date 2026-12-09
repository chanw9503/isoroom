import type { ReactNode } from 'react';

export type FloorViewDesktopProps = {
  heading: ReactNode;
  whenButton: ReactNode;
  summary: ReactNode;
  map: ReactNode;
};

/** PC 틀: 제목, 그 아래 한 줄에 날짜·시간 버튼과 빈 방 수, 아래 큰 가로 지도 (배치만) */
export function FloorViewDesktop({ heading, whenButton, summary, map }: FloorViewDesktopProps) {
  return (
    <section className="flex flex-col gap-5">
      {heading}
      <div className="flex items-center gap-6">
        <div className="shrink-0">{whenButton}</div>
        <div className="flex-1">{summary}</div>
      </div>
      {map}
    </section>
  );
}
