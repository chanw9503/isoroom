import type { RoomSummary } from '@shared/schemas/room';
import type { KstDate } from '@shared/time/kst';

import { dateLabel, hourLabel } from '@client/shared/lib/kst-format';
import { formatWon } from '@client/shared/lib/money';

import type { HourRange } from '../types';

export type ChosenTimeProps = {
  room: RoomSummary;
  date: KstDate;
  range: HourRange;
  /** 바로 예약은 금액을, 문의는 "금액은 확인 후 안내"를 오른쪽 끝에 */
  kind: 'booking' | 'inquiry';
};

/** 고른 방·날짜·시간 요약. 로그인 화면과 예약·문의 폼 맨 위에 같은 모양으로 */
export function ChosenTime({ room, date, range, kind }: ChosenTimeProps) {
  const hours = range.to - range.from;
  return (
    <section
      aria-label="고른 시간"
      className="flex items-end justify-between gap-3 rounded-xl bg-surface px-4 py-3.5"
    >
      <div className="flex flex-col gap-0.5">
        <span className="text-sub font-semibold">
          {room.name} · {hours}시간
        </span>
        <span className="text-small text-ink-sub">
          {dateLabel(date)} {hourLabel(range.from)}~{hourLabel(range.to)}
        </span>
      </div>
      {kind === 'booking' ? (
        <span className="text-figure font-bold">{formatWon(room.hourlyRate * hours)}</span>
      ) : (
        <span className="text-small font-medium text-ink-sub">금액은 확인 후 안내</span>
      )}
    </section>
  );
}
