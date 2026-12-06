import type { MapOrientation } from '../utils/map-rects';

export type FloorViewSkeletonProps = { orientation: MapOrientation };

/** 불러오는 중: 지도 자리만 옅은 면으로 */
export function FloorViewSkeleton({ orientation }: FloorViewSkeletonProps) {
  return (
    <output aria-label="층 지도를 불러오는 중" className="flex flex-col gap-3">
      <div className="h-6 w-40 animate-pulse rounded-sm bg-surface motion-reduce:animate-none" />
      <div
        className="w-full animate-pulse rounded-xl bg-surface motion-reduce:animate-none"
        style={{ aspectRatio: orientation === 'portrait' ? 0.6 : 5 / 3 }}
      />
    </output>
  );
}
