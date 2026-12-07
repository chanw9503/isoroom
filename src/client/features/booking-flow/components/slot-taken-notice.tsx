import { useQuery } from '@tanstack/react-query';
import { useNavigate } from '@tanstack/react-router';

import type { RoomSummary } from '@shared/schemas/room';
import type { KstDate } from '@shared/time/kst';

import { availabilityQueries } from '@client/api/queries/availability-queries';
import { roomQueries } from '@client/api/queries/room-queries';
import { Button } from '@client/shared/ui/button';
import { useClock } from '@client/shared/hooks/use-clock';
import { dateLabel, hourLabel } from '@client/shared/lib/kst-format';
import { formatWon } from '@client/shared/lib/money';
import { openHoursOf, roomHourCells } from '@client/shared/lib/room-day';

import { useBookingFlowStore } from '../stores/booking-flow-store';
import type { HourRange } from '../types';
import { freeRoomsAt, nearbyRanges } from '../utils/suggest';

export type SlotTakenNoticeProps = {
  room: RoomSummary;
  date: KstDate;
  taken: HourRange;
  onPick: (range: HourRange) => void;
  headingLevel: 'h1' | 'h2';
};

const rangeLabel = (range: HourRange) => `${hourLabel(range.from)}~${hourLabel(range.to)}`;

/**
 * 신청하는 사이 다른 분이 먼저 잡았을 때 (시안 S5): 같은 방의 비슷한 시간, 같은 시간의 다른 빈 방.
 * 고르면 안내를 닫는다. 적어 둔 이름·연락처는 그대로 남는다.
 */
export function SlotTakenNotice({
  room,
  date,
  taken,
  onPick,
  headingLevel: Heading,
}: SlotTakenNoticeProps) {
  const clock = useClock();
  const navigate = useNavigate();
  const clearTaken = useBookingFlowStore((state) => state.clearTaken);
  const day = useQuery(availabilityQueries.byDate(date));
  const rooms = useQuery(roomQueries.list());
  const hours = taken.to - taken.from;

  const nearby = day.data
    ? nearbyRanges(openHoursOf(roomHourCells(day.data, room.id, date, clock)), taken)
    : [];
  const otherRooms =
    day.data && rooms.data ? freeRoomsAt(day.data, rooms.data.rooms, taken, room.id) : [];

  function pickRange(range: HourRange) {
    clearTaken();
    onPick(range);
  }

  function pickRoom(other: RoomSummary) {
    clearTaken();
    void navigate({
      to: '/rooms/$roomId/time',
      params: { roomId: other.id },
      search: { date, from: taken.from, to: taken.to },
    });
  }

  return (
    <div className="flex flex-1 flex-col gap-6">
      <div>
        <Heading className="text-page-title font-bold">방금 다른 분이 이 시간을 예약했어요</Heading>
        <p className="mt-1.5 text-sub text-ink-sub">
          {dateLabel(date)} {rangeLabel(taken)}이 마감됐어요. 적어 주신 이름과 연락처는 그대로
          있어요.
        </p>
      </div>

      {nearby.length > 0 && (
        <section className="flex flex-col gap-2.5">
          <h3 id="nearby-title" className="text-section font-semibold">
            {room.name}, 비슷한 시간
          </h3>
          <fieldset
            aria-labelledby="nearby-title"
            className="m-0 flex min-w-0 flex-col gap-2 border-0 p-0"
          >
            {nearby.map((range) => (
              <Choice
                key={range.from}
                label={rangeLabel(range)}
                onClick={() => pickRange(range)}
                title={rangeLabel(range)}
                tag={
                  range.to === taken.from
                    ? '바로 앞'
                    : range.from === taken.to
                      ? '바로 뒤'
                      : undefined
                }
                detail={`${hours}시간 · ${formatWon(room.hourlyRate * hours)}`}
              />
            ))}
          </fieldset>
        </section>
      )}

      {otherRooms.length > 0 && (
        <section className="flex flex-col gap-2.5">
          <h3 id="other-rooms-title" className="text-section font-semibold">
            같은 시간, 다른 빈 방
          </h3>
          <fieldset
            aria-labelledby="other-rooms-title"
            className="m-0 flex min-w-0 flex-col gap-2 border-0 p-0"
          >
            {otherRooms.map((other) => (
              <Choice
                key={other.id}
                label={other.name}
                onClick={() => pickRoom(other)}
                title={other.name}
                detail={`최대 ${other.capacity}명 · ${hours}시간`}
                amount={formatWon(other.hourlyRate * hours)}
              />
            ))}
          </fieldset>
        </section>
      )}

      <Button variant="outline" className="mt-auto" onClick={clearTaken}>
        다른 시간 직접 고르기
      </Button>
    </div>
  );
}

function Choice({
  label,
  title,
  tag,
  detail,
  amount,
  onClick,
}: {
  label: string;
  title: string;
  tag?: string | undefined;
  detail: string;
  amount?: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      className="flex min-h-16 items-center justify-between gap-3 rounded-xl border border-control-border bg-card px-4 py-3 text-left transition-transform duration-(--duration-press) hover:bg-surface active:scale-[0.99] motion-reduce:transition-none"
    >
      <span className="flex flex-col gap-0.5">
        <span className="flex items-center gap-2 text-body font-semibold">
          {title}
          {tag && (
            <span className="rounded-sm bg-surface px-1.5 text-caption font-medium text-ink-sub">
              {tag}
            </span>
          )}
        </span>
        <span className="text-small text-ink-sub">{detail}</span>
      </span>
      {amount && <span className="text-body font-bold">{amount}</span>}
    </button>
  );
}
