import { useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

import { Button } from '@client/shared/ui/button';
import { cn } from '@client/shared/lib/cn';

import { PHOTO_SIZE, photoSrcSet, type RoomPhoto } from '../utils/room-photos';

export type RoomPhotosProps = {
  roomName: string;
  photos: RoomPhoto[];
  className?: string;
};

/**
 * 화면에 보이는 사진 폭. 폰은 화면 폭 전체, PC는 왼쪽 열이다
 * (오른쪽 예약 패널 480px + 왼쪽 열 안쪽 여백 88px을 빼고, 틀이 1440px에서 멈추므로 최대 872px).
 */
const PHOTO_SIZES = '(min-width: 1440px) 872px, (min-width: 1024px) calc(100vw - 568px), 100vw';

/**
 * 방 사진 넘겨 보기. 옆으로 밀면 한 장씩 칸이 맞는다 (브라우저 가로 스크롤 + scroll-snap).
 * 첫 장만 바로 받고 나머지는 넘길 때 받는다. 이전·다음 버튼은 끝에서 반대쪽 끝으로 돌아간다
 * (버튼이 사라지지 않아 키보드 포커스가 남는다).
 */
export function RoomPhotos({ roomName, photos, className }: RoomPhotosProps) {
  const scrollerRef = useRef<HTMLDivElement>(null);
  const [index, setIndex] = useState(0);
  const isSample = photos.some((photo) => photo.isSample);
  const count = photos.length;

  const handleScroll = () => {
    const scroller = scrollerRef.current;
    if (!scroller || scroller.clientWidth === 0) return;
    setIndex(Math.round(scroller.scrollLeft / scroller.clientWidth));
  };

  const goTo = (next: number) => {
    const scroller = scrollerRef.current;
    if (!scroller) return;
    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    scroller.scrollTo({
      left: ((next + count) % count) * scroller.clientWidth,
      behavior: prefersReducedMotion ? 'auto' : 'smooth',
    });
  };

  return (
    <section
      aria-label={`${roomName} 사진`}
      aria-roledescription="사진 넘겨 보기"
      className={cn('relative overflow-hidden bg-surface', className)}
    >
      <div
        ref={scrollerRef}
        onScroll={handleScroll}
        className="flex size-full snap-x snap-mandatory [scrollbar-width:none] overflow-x-auto overscroll-x-contain [&::-webkit-scrollbar]:hidden"
      >
        {photos.map((photo, i) => (
          <img
            key={photo.src}
            src={photo.src}
            srcSet={photoSrcSet(photo.src)}
            sizes={PHOTO_SIZES}
            alt={photo.alt}
            width={PHOTO_SIZE.width}
            height={PHOTO_SIZE.height}
            loading={i === 0 ? 'eager' : 'lazy'}
            fetchPriority={i === 0 ? 'high' : 'auto'}
            decoding="async"
            draggable={false}
            className="size-full shrink-0 snap-start object-cover"
          />
        ))}
      </div>
      {count > 1 && (
        <>
          <StepButton label="이전 사진" side="left" onClick={() => goTo(index - 1)} />
          <StepButton label="다음 사진" side="right" onClick={() => goTo(index + 1)} />
        </>
      )}
      {/* 위쪽 가운데: 왼쪽 위 뒤로 가기, 오른쪽 위 3D 배치, 왼쪽 아래 예약 안내와 겹치지 않는다 */}
      <p
        aria-live="polite"
        className="pointer-events-none absolute top-5 left-1/2 m-0 -translate-x-1/2 rounded-full bg-ink/70 px-2.5 py-1 text-caption font-medium whitespace-nowrap text-on-ink tabular-nums"
      >
        {isSample && '예시 이미지 · '}
        {index + 1} / {count}
      </p>
    </section>
  );
}

/**
 * 이전·다음 버튼. 마우스 기기에서는 늘 보이고, 터치 기기에서는 숨어 있다가 키보드로 오면 보인다
 * (키보드를 붙인 태블릿도 2장째부터 볼 수 있게 탭 순서에는 늘 있다).
 */
function StepButton({
  label,
  side,
  onClick,
}: {
  label: string;
  side: 'left' | 'right';
  onClick: () => void;
}) {
  const Icon = side === 'left' ? ChevronLeft : ChevronRight;
  return (
    <Button
      variant="outline"
      size="icon"
      aria-label={label}
      onClick={onClick}
      className={cn(
        'pointer-events-none absolute top-1/2 -translate-y-1/2 rounded-full bg-card/90 opacity-0 focus-visible:pointer-events-auto focus-visible:opacity-100 pointer-fine:pointer-events-auto pointer-fine:opacity-100',
        side === 'left' ? 'left-3' : 'right-3',
      )}
    >
      <Icon aria-hidden className="size-5" />
    </Button>
  );
}
