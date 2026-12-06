import { Button } from '../components/ui/button';

export type RoomPageSkeletonProps = { isError: boolean; onRetry: () => void };

/** 방 정보를 불러오는 중 / 못 불러옴 */
export function RoomPageSkeleton({ isError, onRetry }: RoomPageSkeletonProps) {
  if (isError) {
    return (
      <main className="mx-auto flex max-w-md flex-col items-center gap-4 px-5 py-16 text-center">
        <h1 className="text-section font-semibold">방 정보를 불러오지 못했어요</h1>
        <p className="text-sub text-ink-sub">연결을 확인하고 다시 시도해 주세요.</p>
        <Button variant="outline" onClick={onRetry}>
          다시 시도
        </Button>
      </main>
    );
  }
  return (
    <div aria-label="방 정보를 불러오는 중" className="flex flex-col gap-5">
      <div className="h-72 animate-pulse bg-surface" />
      <div className="mx-5 h-8 w-32 animate-pulse rounded-md bg-surface" />
      <div className="mx-5 h-16 animate-pulse rounded-md bg-surface" />
    </div>
  );
}
