import { useRef, useState, type ReactNode } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

import { Button } from '@client/shared/ui/button';
import { cn } from '@client/shared/lib/cn';

import { PHOTO_SIZE, photoSrcSet, type RoomPhoto } from '../utils/room-photos';

export type RoomPhotosProps = {
  roomName: string;
  photos: RoomPhoto[];
  /** 오른쪽 위 자리 (3D 배치 버튼) */
  action?: ReactNode;
  className?: string;
};

/** 폰은 화면 폭 전체, PC는 왼쪽 열(오른쪽 예약 패널 480px을 뺀 폭) */
const PHOTO_SIZES = '(min-width: 1024px) calc(100vw - 568px), 100vw';

/**
 * 방 사진 넘겨 보기. 옆으로 밀면 한 장씩 칸이 맞는다 (브라우저 가로 스크롤 + scroll-snap).
 * 첫 장만 바로 받고 나머지는 넘길 때 받는다. 마우스 기기에는 이전·다음 버튼을 둔다.
 */
export function RoomPhotos({ roomName, photos, action, className }: RoomPhotosProps) {
  const scrollerRef = useRef<HTMLDivElement>(null);
  const [index, setIndex] = useState(0);
  const isSample = photos.some((photo) => photo.isSample);
  const isFirst = index === 0;
  const isLast = index === photos.length - 1;

  const handleScroll = () => {
    const scroller = scrollerRef.current;
    if (!scroller || scroller.clientWidth === 0) return;
    setIndex(Math.round(scroller.scrollLeft / scroller.clientWidth));
  };

  const goTo = (next: number) => {
    const scroller = scrollerRef.current;
    scroller?.scrollTo({ left: next * scroller.clientWidth, behavior: 'smooth' });
  };

  return (
    <section
      aria-label={`${roomName} 사진`}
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
      {photos.length > 1 && (
        <>
          <Button
            variant="outline"
            size="icon"
            aria-label="이전 사진"
            onClick={() => goTo(index - 1)}
            className={cn(
              'absolute top-1/2 left-3 hidden -translate-y-1/2 rounded-full bg-card/90',
              !isFirst && '[@media(pointer:fine)]:inline-flex',
            )}
          >
            <ChevronLeft aria-hidden className="size-5" />
          </Button>
          <Button
            variant="outline"
            size="icon"
            aria-label="다음 사진"
            onClick={() => goTo(index + 1)}
            className={cn(
              'absolute top-1/2 right-3 hidden -translate-y-1/2 rounded-full bg-card/90',
              !isLast && '[@media(pointer:fine)]:inline-flex',
            )}
          >
            <ChevronRight aria-hidden className="size-5" />
          </Button>
        </>
      )}
      {action && <div className="absolute top-3 right-3">{action}</div>}
      <p className="pointer-events-none absolute right-3 bottom-3 m-0 rounded-full bg-ink/70 px-2.5 py-1 text-caption font-medium text-on-ink tabular-nums">
        {isSample && '예시 이미지 · '}
        {index + 1} / {photos.length}
      </p>
    </section>
  );
}
