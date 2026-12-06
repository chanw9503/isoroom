import { Button } from '@client/components/ui/button';

export type DayErrorProps = { onRetry: () => void };

/** 시간표를 못 불러옴: 이유 한 줄과 다시 시도 */
export function DayError({ onRetry }: DayErrorProps) {
  return (
    <div className="flex flex-col items-center gap-4 rounded-xl bg-surface px-6 py-12 text-center">
      <p className="text-section font-semibold">빈 시간을 불러오지 못했어요</p>
      <p className="text-sub text-ink-sub">연결을 확인하고 다시 시도해 주세요.</p>
      <Button variant="outline" onClick={onRetry}>
        다시 시도
      </Button>
    </div>
  );
}
