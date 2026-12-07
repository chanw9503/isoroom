import type { ReactNode } from 'react';

export type RoomViewMobileProps = {
  back: ReactNode;
  photo: ReactNode;
  facts: ReactNode;
  freeHours: ReactNode;
  cta: ReactNode;
};

/** 폰 방 보기 틀 (시안 2-1): 사진, 방 정보, 빈 시간, 아래 고정 버튼 (배치만) */
export function RoomViewMobile({ back, photo, facts, freeHours, cta }: RoomViewMobileProps) {
  return (
    <div className="flex min-h-dvh flex-col">
      <div className="relative">
        {photo}
        <div className="absolute top-1 left-1">{back}</div>
      </div>
      <main className="flex flex-1 flex-col gap-7 px-5 pt-5 pb-[calc(112px+env(safe-area-inset-bottom))]">
        {facts}
        {freeHours}
      </main>
      <div className="fixed inset-x-0 bottom-0 z-(--z-bar) border-t border-rule bg-card px-5 pt-3.5 pb-[calc(16px+env(safe-area-inset-bottom))]">
        {cta}
      </div>
    </div>
  );
}
