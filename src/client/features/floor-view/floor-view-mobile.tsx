import type { ReactNode } from 'react';

export type FloorViewMobileProps = { whenButton: ReactNode; summary: ReactNode; map: ReactNode };

/** 폰 틀: 날짜·시간 버튼, 빈 방 수, 세로 지도, 안내 한 줄 (배치만) */
export function FloorViewMobile({ whenButton, summary, map }: FloorViewMobileProps) {
  return (
    <div className="flex flex-col gap-4">
      {whenButton}
      {summary}
      {map}
      <p className="text-center text-caption text-ink-muted">
        방을 누르면 사진과 빈 시간을 볼 수 있어요
      </p>
    </div>
  );
}
