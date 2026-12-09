import { Link } from '@tanstack/react-router';

import { monthDayLabel } from '@client/shared/lib/kst-format';

import type { LandingDay } from '../hooks/use-open-rooms';

export type TodayBarProps = {
  /** 볼 날. 미리 그린 화면을 이어받기 전에는 아직 모른다 */
  day: LandingDay | undefined;
  /** 빈 시간이 남은 연습실 수. 아직 모르면 없다 */
  freeCount: number | undefined;
};

/** 화면 아래 고정 바: 오늘 빈 방 수와 빈 시간 보기 */
export function TodayBar({ day, freeCount }: TodayBarProps) {
  const dayText = day ? `${day.dayWord} ${monthDayLabel(day.date)}` : '\u00a0';
  return (
    <div className="sticky bottom-0 z-(--z-bar) border-t border-stage-rule bg-stage-paper">
      <div className="mx-auto flex max-w-3xl items-center gap-3 px-4 pt-3 pb-[max(16px,env(safe-area-inset-bottom))] lg:px-10">
        <p className="flex-1 text-sub font-medium">
          {freeCount === undefined ? dayText : `${dayText} · 빈 방 ${freeCount}개`}
        </p>
        <Link
          to="/rooms"
          className="flex min-h-13 items-center justify-center rounded-xl bg-stage-ink px-5.5 text-body font-medium text-stage-paper focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-stage-ink"
        >
          빈 시간 보기
        </Link>
      </div>
    </div>
  );
}
