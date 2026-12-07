import { Link } from '@tanstack/react-router';
import { ChevronRight } from 'lucide-react';

import type { KstDate } from '@shared/time/kst';

import { dateLabel, hourLabel } from '@client/shared/lib/kst-format';

import type { EarliestFree } from '../utils/earliest-free';

export type OpenRoomsProps = {
  date: KstDate;
  isToday: boolean;
  rows: EarliestFree[] | undefined;
  isError: boolean;
  onRetry: () => void;
};

/** 오늘(또는 내일) 방마다 가장 이른 빈 시간. 누르면 그 방의 그 시간으로 간다 */
export function OpenRooms({ date, isToday, rows, isError, onRetry }: OpenRoomsProps) {
  const dayWord = isToday ? '오늘' : '내일';
  return (
    <section
      id="open-rooms"
      aria-labelledby="open-rooms-title"
      className="landing-rise mx-auto max-w-3xl scroll-mt-6 px-5 pt-18 lg:px-10 lg:pt-24"
    >
      <div className="flex items-baseline justify-between">
        <h2
          id="open-rooms-title"
          className="landing-display text-[26px] font-semibold tracking-[-0.8px] lg:text-[32px]"
        >
          {dayWord} 비어 있는 방
        </h2>
        <span className="flex items-center gap-1.5 text-caption text-status-open-ink">
          <i aria-hidden className="landing-live-dot block size-1.75 rounded-full bg-current" />
          실시간
        </span>
      </div>
      <p className="mt-1.5 text-caption text-stage-sub tabular-nums">
        {dateLabel(date)} {dayWord}
      </p>
      <OpenRoomsBody
        rows={rows}
        isError={isError}
        onRetry={onRetry}
        date={date}
        dayWord={dayWord}
      />
    </section>
  );
}

function OpenRoomsBody({
  date,
  dayWord,
  rows,
  isError,
  onRetry,
}: Omit<OpenRoomsProps, 'isToday'> & { dayWord: string }) {
  if (isError) {
    return (
      <div className="mt-4.5 flex flex-col items-start gap-3 border-t border-stage-ink py-6">
        <p className="text-body font-medium">빈 방을 불러오지 못했어요</p>
        <button
          type="button"
          onClick={onRetry}
          className="min-h-touch-min rounded-lg border border-stage-ink px-4 text-small font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-stage-ink"
        >
          다시 시도
        </button>
      </div>
    );
  }

  if (!rows) {
    return (
      <output className="mt-4.5 block border-t border-stage-ink">
        <span className="sr-only">빈 방 불러오는 중</span>
        {[0, 1, 2].map((i) => (
          <div
            key={i}
            aria-hidden
            className="flex min-h-15.5 items-center border-b border-stage-rule"
          >
            <span className="h-4 w-24 rounded bg-stage-rule motion-safe:animate-pulse" />
          </div>
        ))}
      </output>
    );
  }

  const openRows = rows.filter((row) => row.hour !== null);
  if (openRows.length === 0) {
    return (
      <div className="mt-4.5 flex flex-col items-start gap-3 border-t border-stage-ink py-6">
        <p className="text-body font-medium">{dayWord}은 빈 방이 없어요</p>
        <Link
          to="/"
          className="text-small font-medium underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-stage-ink"
        >
          다른 날 보기
        </Link>
      </div>
    );
  }

  return (
    <ul className="mt-4.5 border-t border-stage-ink">
      {rows.map(({ room, hour }) => (
        <li key={room.id} className="border-b border-stage-rule">
          {hour === null ? (
            <div className="flex min-h-15.5 items-center gap-3 text-stage-sub">
              <span className="flex-1 text-[17px] font-medium">{room.name}</span>
              <span className="text-small">{dayWord}은 마감</span>
              <span className="w-4" aria-hidden />
            </div>
          ) : (
            <Link
              to="/rooms/$roomId"
              params={{ roomId: room.id }}
              search={{ date, hour }}
              aria-label={`${room.name}, ${hourLabel(hour)}부터 비어 있어요`}
              className="flex min-h-15.5 items-center gap-3 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-stage-ink"
            >
              <span className="flex-1 text-[17px] font-medium">{room.name}</span>
              <span className="text-small text-status-open-ink tabular-nums">
                {hourLabel(hour)}부터
              </span>
              <ChevronRight aria-hidden className="size-4 text-stage-sub" />
            </Link>
          )}
        </li>
      ))}
    </ul>
  );
}
