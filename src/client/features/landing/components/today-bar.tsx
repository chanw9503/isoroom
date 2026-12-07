import { Link } from '@tanstack/react-router';

import type { KstDate } from '@shared/time/kst';

import { monthDayLabel } from '@client/shared/lib/kst-format';

export type TodayBarProps = {
  date: KstDate;
  isToday: boolean;
  /** 빈 시간이 남은 연습실 수. 아직 모르면 없다 */
  freeCount: number | undefined;
};

/** 화면 아래 고정 바: 오늘 빈 방 수와 빈 시간 보기 */
export function TodayBar({ date, isToday, freeCount }: TodayBarProps) {
  const dayText = `${isToday ? '오늘' : '내일'} ${monthDayLabel(date)}`;
  return (
    <div className="sticky bottom-0 z-(--z-bar) border-t border-stage-rule bg-stage-paper/95 backdrop-blur-sm">
      <div className="mx-auto flex max-w-3xl items-center gap-3 px-4 pt-3 pb-[max(16px,env(safe-area-inset-bottom))] lg:px-10">
        <p className="flex-1 text-sub font-medium">
          {freeCount === undefined ? dayText : `${dayText} · 빈 방 ${freeCount}개`}
        </p>
        <Link
          to="/"
          className="flex min-h-13 items-center justify-center rounded-xl bg-stage-ink px-5.5 text-body font-medium text-stage-paper focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-stage-ink"
        >
          빈 시간 보기
        </Link>
      </div>
    </div>
  );
}
