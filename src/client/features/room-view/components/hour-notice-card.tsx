import { Link } from '@tanstack/react-router';
import { ArrowRight } from 'lucide-react';

import type { KstDate } from '@shared/time/kst';

import { hourLabel } from '@client/shared/lib/kst-format';

import type { HourNotice } from '../utils/hour-notice';

export type HourNoticeCardProps = { roomId: string; date: KstDate; notice: HourNotice };

const STATE_LABEL = { booked: '예약됨', pending: '예약 중' } as const;

/**
 * 고른 시간이 찬 방이면 방 그림 위 왼쪽 아래에 붙는 작은 안내.
 * "다음 빈 시간"을 누르면 그 시간이 골라진 채 시간 고르기로 간다.
 */
export function HourNoticeCard({ roomId, date, notice }: HourNoticeCardProps) {
  const { state, start, end, nextFree } = notice;
  return (
    <aside
      aria-label="고른 시간 안내"
      className="absolute bottom-3 left-3 flex max-w-[calc(100%-1.5rem)] flex-col gap-0.5 rounded-lg bg-card/95 px-3 py-2 shadow-sm"
    >
      <p className="m-0 text-small font-semibold text-ink">
        {STATE_LABEL[state]} · {hourLabel(start)}~{hourLabel(end)}
      </p>
      {nextFree === null ? (
        <p className="m-0 text-small text-ink-sub">이날은 더 빈 시간이 없어요</p>
      ) : (
        <Link
          to="/rooms/$roomId/time"
          params={{ roomId }}
          search={{ date, from: nextFree }}
          className="inline-flex min-h-8 items-center gap-1 text-small font-medium text-ink-sub underline-offset-4 hover:underline"
        >
          다음 빈 시간 {hourLabel(nextFree)}
          <ArrowRight aria-hidden className="size-3.5" />
        </Link>
      )}
    </aside>
  );
}
