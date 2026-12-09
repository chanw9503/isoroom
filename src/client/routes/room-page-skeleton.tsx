import type { ReactNode } from 'react';

import { STUDIO_NAME } from '../features/floor-view/constants';
import { RoomViewDesktop } from '../features/room-view/room-view-desktop';
import { RoomViewMobile } from '../features/room-view/room-view-mobile';
import { SiteHeader } from '../shared/components/site-header';
import { useIsDesktop } from '../shared/hooks/use-is-desktop';
import { cn } from '../shared/lib/cn';
import { Button } from '../shared/ui/button';

export type RoomPageSkeletonProps = {
  isError: boolean;
  onRetry: () => void;
  /**
   * 폰에서 어느 화면 틀인가. view: 방 보기(사진·방 정보·아래 버튼),
   * step: 시간 고르기·예약자 정보·문의(위 줄 + 내용). PC는 모두 같은 틀(왼쪽 사진, 오른쪽 패널).
   */
  variant?: 'view' | 'step';
  /** 불러오는 동안에도 누를 수 있는 돌아가기 링크 (그 화면이 실제로 쓰는 것) */
  back?: ReactNode;
};

// 움직임 줄이기를 켠 사람에게는 깜빡이지 않는다 (tokens.css, floor-view-skeleton과 같음)
const PULSE = 'animate-pulse bg-surface motion-reduce:animate-none';
const BLOCK = cn('block rounded-md', PULSE);
const LOADING_LABEL = '방 정보를 불러오는 중';

/**
 * 방 정보를 불러오는 중 / 못 불러옴. 실제 화면과 같은 틀(RoomViewMobile·RoomViewDesktop)에
 * 같은 크기의 빈 자리를 그려서, 불러온 뒤 화면이 튀지 않게 한다.
 */
export function RoomPageSkeleton({
  isError,
  onRetry,
  variant = 'view',
  back,
}: RoomPageSkeletonProps) {
  const isDesktop = useIsDesktop();

  if (isError) {
    // 못 불러와도 돌아갈 길은 남긴다 (인앱 브라우저는 뒤로가기 손짓이 약하다)
    return (
      <div className="flex min-h-dvh flex-col">
        {isDesktop && <SiteHeader studioName={STUDIO_NAME} />}
        {back && <div className="flex px-4 pt-2 lg:px-10">{back}</div>}
        <main className="mx-auto flex max-w-md flex-col items-center gap-4 px-5 py-16 text-center">
          <h1 className="text-section font-semibold">방 정보를 불러오지 못했어요</h1>
          <p className="text-sub text-ink-sub">연결을 확인하고 다시 시도해 주세요.</p>
          <Button variant="outline" onClick={onRetry}>
            다시 시도
          </Button>
        </main>
      </div>
    );
  }

  if (isDesktop) {
    return (
      <RoomViewDesktop
        header={<SiteHeader studioName={STUDIO_NAME} />}
        back={back ?? <span className="h-touch-min" />}
        photo={<PhotoAndFacts photoClassName="h-[440px] rounded-xl" withFacts />}
        facts={null}
        panel={<PanelBlocks />}
      />
    );
  }

  if (variant === 'step') {
    return (
      <div className="flex min-h-dvh flex-col">
        <div className="flex h-13 items-center justify-between pr-4 pl-1">
          {back ?? <span className="size-touch-min" />}
          <span className={cn(BLOCK, 'h-5 w-20')} />
        </div>
        <main className="flex flex-1 flex-col px-5 pt-2">
          <output aria-label={LOADING_LABEL} className="flex flex-1 flex-col">
            <span className="sr-only">{LOADING_LABEL}</span>
            <PanelBlocks />
          </output>
        </main>
      </div>
    );
  }

  return (
    <RoomViewMobile
      back={back}
      photo={<PhotoAndFacts photoClassName="h-72" />}
      facts={<FactsBlocks />}
      freeHours={
        <span className="flex flex-col gap-3">
          <span className={cn(BLOCK, 'h-6 w-28')} />
          <span className={cn('block h-touch-min rounded-full', PULSE)} />
        </span>
      }
      cta={<span className={cn('block h-cta rounded-lg', PULSE)} />}
    />
  );
}

/**
 * 사진 자리(와 PC에서는 방 이름·요금 한 줄 자리). 화면 읽기에는 "불러오는 중" 하나로 들린다.
 * 폰 틀은 사진과 방 정보 사이에 여백이 있어 방 정보 자리를 따로 그린다.
 */
function PhotoAndFacts({
  photoClassName,
  withFacts = false,
}: {
  photoClassName: string;
  withFacts?: boolean;
}) {
  return (
    <output aria-label={LOADING_LABEL} className="flex flex-col gap-5">
      <span className="sr-only">{LOADING_LABEL}</span>
      <span data-testid="room-photo-placeholder" className={cn('block', PULSE, photoClassName)} />
      {withFacts && <FactsBlocks />}
    </output>
  );
}

/** 방 이름(h1)과 시간당·인원·악기 한 줄 (RoomFacts와 같은 자리) */
function FactsBlocks() {
  return (
    <span className="flex flex-col gap-5 lg:gap-6">
      <span className={cn(BLOCK, 'h-8 w-36 lg:h-9')} />
      <span className="flex border-y border-rule py-4">
        {[0, 1, 2].map((key) => (
          <span
            key={key}
            className="flex flex-1 flex-col gap-1 border-rule px-1 not-first:border-l not-first:pl-4"
          >
            <span className={cn(BLOCK, 'h-4 w-12')} />
            <span className={cn(BLOCK, 'h-6 w-20')} />
          </span>
        ))}
      </span>
    </span>
  );
}

/**
 * 시간 고르기 패널 자리 (TimePicker와 같은 자리): 제목·안내, 7일 날짜 줄, 색 설명과 시간칸 12개,
 * 아래 버튼. 폰에서는 버튼 줄이 화면 아래에 붙는다.
 */
function PanelBlocks() {
  return (
    <span className="flex flex-1 flex-col gap-4">
      <span className="flex flex-col gap-1.5">
        <span className={cn(BLOCK, 'h-8 w-48')} />
        <span className={cn(BLOCK, 'h-5.5 w-60')} />
      </span>
      <span className="block border-b border-rule pb-3">
        <span className={cn(BLOCK, 'h-[87px] rounded-lg')} />
      </span>
      <span className="flex flex-1 flex-col gap-3 pt-2">
        <span className={cn(BLOCK, 'h-5 w-44')} />
        <span className="grid grid-cols-3 gap-2">
          {Array.from({ length: 12 }, (_, key) => (
            <span key={key} className={cn(BLOCK, 'h-14 rounded-lg lg:h-12')} />
          ))}
        </span>
      </span>
      <span className="-mx-5 flex flex-col border-t border-rule px-5 pt-3.5 pb-[calc(16px+env(safe-area-inset-bottom))] lg:mx-0 lg:px-0 lg:pb-0">
        <span className={cn('block h-cta rounded-lg', PULSE)} />
      </span>
    </span>
  );
}
