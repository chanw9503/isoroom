import { useState, type ReactNode } from 'react';

import { POLICY } from '@shared/constants/policy-defaults';

import type { RoomSummary } from '@shared/schemas/room';
import type { KstDate } from '@shared/time/kst';

import { WeekStrip } from '@client/shared/components/week-strip';
import { Button } from '@client/shared/ui/button';
import { useClock } from '@client/shared/hooks/use-clock';
import { bookableDates } from '@client/shared/lib/booking-window';
import { dateLabel, hourLabel } from '@client/shared/lib/kst-format';
import { formatWon } from '@client/shared/lib/money';
import { nextRange } from '@client/shared/lib/hour-range';
import { openHoursOf } from '@client/shared/lib/room-day';

import { useRoomDay } from '../hooks/use-room-day';
import { useBookingFlowStore } from '../stores/booking-flow-store';
import type { HourRange } from '../types';
import { meetsMinHours } from '../utils/range';
import { DayError } from './day-error';
import { HourGrid } from './hour-grid';
import { SlotTakenNotice } from './slot-taken-notice';

export type TimePickerProps = {
  room: RoomSummary;
  date: KstDate;
  range: HourRange | null;
  onDateChange: (date: KstDate) => void;
  onRangeChange: (range: HourRange | null) => void;
  onNext: (range: HourRange) => void;
  /** 화면 맨 위 제목 단계. 폰은 h1, PC 패널은 h2 */
  headingLevel: 'h1' | 'h2';
};

/** 시간 고르기 (시안 2-2): 날짜 줄 → 하루 시간표에서 시작·끝을 차례로 → 합계와 다음 버튼 */
export function TimePicker({
  room,
  date,
  range,
  onDateChange,
  onRangeChange,
  onNext,
  headingLevel: Heading,
}: TimePickerProps) {
  const clock = useClock();
  const day = useRoomDay(room.id, date);
  const [notice, setNotice] = useState('');
  const taken = useBookingFlowStore((state) => state.taken);
  const isTakenHere = taken !== null && taken.roomId === room.id && taken.date === date;

  function handleTap(hour: number) {
    if (!day.cells) return;
    const result = nextRange(range, hour, openHoursOf(day.cells));
    setNotice(
      result.blocked ? '중간에 예약된 시간이 있어요. 이어지는 빈 시간만 고를 수 있어요.' : '',
    );
    onRangeChange(result.range);
  }

  function handleDateChange(next: KstDate) {
    setNotice('');
    onDateChange(next);
  }

  if (isTakenHere) {
    return (
      <SlotTakenNotice
        room={room}
        date={date}
        taken={taken}
        onPick={onRangeChange}
        headingLevel={Heading}
      />
    );
  }

  return (
    <div className="flex flex-1 flex-col gap-4">
      <div>
        <Heading className="text-page-title font-bold">
          {room.bookingMode === 'inquiry' ? '언제 쓰실 건가요?' : '언제 연습할까요?'}
        </Heading>
        <p className="mt-1.5 text-sub text-ink-sub">시작 시간과 끝 시간을 차례로 눌러요.</p>
      </div>
      <div className="border-b border-rule pb-3">
        <WeekStrip dates={bookableDates(clock)} selected={date} onSelect={handleDateChange} />
      </div>
      <output className="block text-small font-medium text-status-held-ink empty:hidden">
        {notice}
      </output>
      <div className="flex-1 pt-2">
        {day.cells ? (
          <HourGrid cells={day.cells} range={range} isStale={day.isStale} onTap={handleTap} />
        ) : day.isError ? (
          <DayError onRetry={day.refetch} />
        ) : (
          <div
            aria-label="시간표를 불러오는 중"
            className="h-96 animate-pulse rounded-xl bg-surface"
          />
        )}
      </div>
      <NextBar room={room} date={date} range={day.isStale ? null : range} onNext={onNext} />
    </div>
  );
}

function NextBar({
  room,
  date,
  range,
  onNext,
}: {
  room: RoomSummary;
  date: KstDate;
  range: HourRange | null;
  onNext: (range: HourRange) => void;
}) {
  const isInquiry = room.bookingMode === 'inquiry';
  if (!range) {
    return (
      <Footer>
        <Button size="cta" disabled>
          시간을 골라 주세요
        </Button>
      </Footer>
    );
  }
  const hours = range.to - range.from;
  const isLongEnough = meetsMinHours(range, room.bookingMode);
  return (
    <Footer>
      <div className="flex items-baseline justify-between">
        <span className="text-small text-ink-sub">
          {dateLabel(date)} {hourLabel(range.from)}~{hourLabel(range.to)}
        </span>
        {!isInquiry && (
          <span className="text-figure font-bold">{formatWon(room.hourlyRate * hours)}</span>
        )}
      </div>
      {!isLongEnough && (
        <p className="text-small text-ink-sub">
          {room.kind === 'hall' ? '아트홀은' : '이 방은'} {POLICY.minHours[room.bookingMode]}시간
          이상 빌릴 수 있어요
        </p>
      )}
      <Button size="cta" disabled={!isLongEnough} onClick={() => onNext(range)}>
        {hours}시간 {isInquiry ? '문의하기' : '예약하기'}
      </Button>
    </Footer>
  );
}

function Footer({ children }: { children: ReactNode }) {
  return (
    <div className="sticky bottom-0 -mx-5 flex flex-col gap-3 border-t border-rule bg-card px-5 pt-3.5 pb-[calc(16px+env(safe-area-inset-bottom))] lg:static lg:mx-0 lg:px-0 lg:pb-0">
      {children}
    </div>
  );
}
