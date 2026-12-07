import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { CircleAlert, Info, LoaderCircle } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';

import { QUICK_SOURCES, type AdminBooking } from '@shared/schemas/admin';
import { addDays, kstTimeOf, todayOf, weekdayOf, type KstDate } from '@shared/time/kst';

import { ApiError } from '@client/api/api-client';
import { roomQueries } from '@client/api/queries/room-queries';
import { DateCalendar } from '@client/components/common/date-calendar';
import { Button } from '@client/components/ui/button';
import { useClock } from '@client/hooks/use-clock';
import { nextRange, type HourRange } from '@client/lib/hour-range';
import { WEEKDAY_SHORT } from '@client/lib/kst-format';
import { formatWon } from '@client/lib/money';

import { adminQueries } from '../api/admin-queries';
import { useQuickBooking } from '../hooks/use-quick-booking';
import type { QuickPreset } from '../stores/quick-booking-store';
import { SOURCE_LABEL } from '../utils/format';
import {
  hourRangeLabel,
  quickDateRange,
  quickHourCells,
  quickOpenHours,
  QUICK_WINDOW_DAYS,
  quickRooms,
  takenLabel,
  type QuickCell,
} from '../utils/quick';
import { readRecentRoom, saveRecentRoom } from '../utils/recent-room';
import { ChoiceChips } from './choice-chips';
import { QuickHourGrid } from './quick-hour-grid';

type QuickSource = (typeof QUICK_SOURCES)[number];
type DateChoice = 'today' | 'tomorrow' | 'other';

const SOURCE_OPTIONS = QUICK_SOURCES.map((value) => ({ value, label: SOURCE_LABEL[value] }));

export type QuickBookingFormProps = {
  preset: QuickPreset;
  onDone: () => void;
};

/**
 * 빠른 입력 (시안 4-5·4-9·4-10). 날짜 → 방 → 시간칸 → 출처 → 저장.
 * 금액은 보여주기만 하고 보내지 않는다 (서버가 방 요금 × 시간으로 정함, 절대 규칙 3).
 */
export function QuickBookingForm({ preset, onDone }: QuickBookingFormProps) {
  const clock = useClock();
  const today = todayOf(clock);
  const dateWindow = quickDateRange(clock);
  const isPresetDateOk =
    preset.date !== undefined && preset.date >= dateWindow.first && preset.date <= dateWindow.last;

  const [date, setDate] = useState<KstDate>(isPresetDateOk ? (preset.date as KstDate) : today);
  const [isCalendarOpen, setIsCalendarOpen] = useState(false);
  const [roomChoice, setRoomChoice] = useState<string | null>(preset.roomId ?? null);
  const [recentRoom] = useState(readRecentRoom);
  const [range, setRange] = useState<HourRange | null>(
    preset.hour === undefined ? null : { from: preset.hour, to: preset.hour + 1 },
  );
  const [source, setSource] = useState<QuickSource>('naver');
  const [name, setName] = useState('');
  const [memo, setMemo] = useState('');
  const [shownTaken, setShownTaken] = useState<AdminBooking | null>(null);
  const [slotTaken, setSlotTaken] = useState<HourRange | null>(null);
  const isSubmitting = useRef(false);
  const slotTakenRef = useRef<HTMLDivElement>(null);

  // 방금 찬 시간 안내가 뜨면 포커스를 옮긴다 (저장 버튼이 막혀 포커스가 사라지지 않게)
  useEffect(() => {
    if (slotTaken) slotTakenRef.current?.focus();
  }, [slotTaken]);

  const roomList = useQuery(roomQueries.list());
  const day = useQuery({ ...adminQueries.byDate(date), placeholderData: keepPreviousData });
  const save = useQuickBooking();

  const rooms = quickRooms(roomList.data?.rooms ?? []);
  const room =
    rooms.find((r) => r.id === roomChoice) ??
    rooms.find((r) => r.id === recentRoom) ??
    rooms[0] ??
    null;
  const cells = room && day.data ? quickHourCells(day.data.bookings, room.id, date, clock) : [];

  function resetPick() {
    setRange(null);
    setShownTaken(null);
    setSlotTaken(null);
  }

  function handleDate(choice: DateChoice) {
    if (choice === 'other') {
      setIsCalendarOpen(true);
      return;
    }
    setIsCalendarOpen(false);
    setDate(choice === 'today' ? today : addDays(today, 1));
    resetPick();
  }

  function handleTap(cell: QuickCell) {
    if (cell.state === 'taken') {
      setShownTaken(cell.booking);
      return;
    }
    if (cell.state === 'past') return;
    setShownTaken(null);
    setSlotTaken(null);
    const result = nextRange(range, cell.hour, quickOpenHours(cells));
    // 찬 칸을 넘어 늘릴 수 없으면 누른 칸에서 새로 시작한다
    setRange(result.blocked ? { from: cell.hour, to: cell.hour + 1 } : result.range);
  }

  function handleSave() {
    if (!room || !range || isSubmitting.current) return;
    isSubmitting.current = true;
    const hours = Array.from({ length: range.to - range.from }, (_, i) => range.from + i);
    const trimmedName = name.trim();
    const trimmedMemo = memo.trim();
    save.mutate(
      {
        roomId: room.id,
        date,
        hours,
        source,
        ...(trimmedName && { name: trimmedName }),
        ...(trimmedMemo && { memo: trimmedMemo }),
      },
      {
        onSuccess: () => {
          saveRecentRoom(room.id);
          toast.success(
            `${room.name} · ${Number(date.slice(8))}일 ${hourRangeLabel(range.from, range.to)} 저장했어요`,
          );
          onDone();
        },
        onError: (error) => {
          if (error instanceof ApiError && error.code === 'SLOT_TAKEN') {
            setSlotTaken(range);
            setRange(null);
            setShownTaken(null);
          }
        },
        onSettled: () => {
          isSubmitting.current = false;
        },
      },
    );
  }

  if (roomList.isError || (day.isError && !day.data)) {
    return (
      <div role="alert" className="flex flex-col items-center gap-3 px-5 py-10 text-center">
        <p className="text-sub text-ink-sub">시간표를 불러오지 못했어요.</p>
        <Button
          variant="secondary"
          onClick={() => {
            void roomList.refetch();
            void day.refetch();
          }}
        >
          다시 시도
        </Button>
      </div>
    );
  }
  if (!room || !day.data) {
    return <p className="px-5 py-10 text-center text-sub text-ink-muted">불러오는 중…</p>;
  }

  const dateChoice: DateChoice = isCalendarOpen
    ? 'other'
    : date === today
      ? 'today'
      : date === addDays(today, 1)
        ? 'tomorrow'
        : 'other';
  const isOtherDate = dateChoice === 'other' && !isCalendarOpen;
  const now = kstTimeOf(clock.now());
  const nowLabel = `${String(now.hour).padStart(2, '0')}:${String(now.minute).padStart(2, '0')}`;
  const canSave = range !== null && !isCalendarOpen && !save.isPending;
  const calendarDates = Array.from({ length: QUICK_WINDOW_DAYS }, (_, i) =>
    addDays(dateWindow.first, i),
  );

  return (
    <>
      <div className="flex min-h-0 flex-1 flex-col gap-3.5 overflow-y-auto px-5 pt-1.5 pb-3 lg:px-7">
        <ChoiceChips<DateChoice>
          label="날짜"
          value={dateChoice}
          onChange={handleDate}
          onReselect={(choice) => {
            if (choice === 'other') setIsCalendarOpen(true);
          }}
          options={[
            { value: 'today', label: <ChipLabel main="오늘" sub={dayLabel(today)} /> },
            {
              value: 'tomorrow',
              label: <ChipLabel main="내일" sub={dayLabel(addDays(today, 1))} />,
            },
            {
              value: 'other',
              label: isOtherDate ? <ChipLabel main={dayLabel(date)} /> : '다른 날',
            },
          ]}
        />
        {isCalendarOpen && (
          <DateCalendar
            selectable={calendarDates}
            selected={date}
            onSelect={(next) => {
              setDate(next);
              setIsCalendarOpen(false);
              resetPick();
            }}
          />
        )}
        <ChoiceChips
          label="방"
          value={room.id}
          onChange={(next) => {
            setRoomChoice(next);
            resetPick();
          }}
          options={rooms.map((r) => ({
            value: r.id,
            label: <ChipLabel main={r.name} sub={r.id === recentRoom ? '최근' : undefined} />,
          }))}
        />
        <div className="flex flex-col gap-2.5">
          {slotTaken && (
            <div
              ref={slotTakenRef}
              role="alert"
              tabIndex={-1}
              className="flex items-start gap-2 rounded-xl bg-status-held-bg px-3.5 py-3 text-sub font-semibold text-status-held-ink"
            >
              <CircleAlert aria-hidden className="mt-0.5 size-5 shrink-0" />
              <p>
                {hourRangeLabel(slotTaken.from, slotTaken.to)}에 방금 웹 예약이 들어왔어요. 손님께
                다른 시간을 여쭤 주세요.
                <span className="block text-caption font-medium text-ink-sub">
                  시간칸을 새로 받았어요. 출처·이름은 그대로예요.
                </span>
              </p>
            </div>
          )}
          <div>
            <div className="mb-1.5 flex justify-between text-caption text-ink-muted">
              <span>시간 · 시작 칸, 마지막 칸 (한 칸 = 1시간)</span>
              {date === today && <span>지금 {nowLabel}</span>}
            </div>
            <QuickHourGrid
              cells={cells}
              range={range}
              isStale={day.isPlaceholderData}
              onTap={handleTap}
            />
          </div>
          {shownTaken && (
            <output className="flex items-center gap-2 rounded-md bg-surface px-3 py-2.5 text-small">
              <Info aria-hidden className="size-4.5 shrink-0 text-status-busy-ink" />
              {takenLabel(shownTaken)}
            </output>
          )}
        </div>
        <ChoiceChips
          label="어디서 받은 예약인가요?"
          value={source}
          onChange={setSource}
          options={SOURCE_OPTIONS}
        />
        <div className="grid grid-cols-[1fr_1.4fr] gap-3">
          <TextField
            label="이름 (선택)"
            value={name}
            onChange={setName}
            placeholder="손님 이름"
            maxLength={30}
          />
          <TextField
            label="메모 (선택)"
            value={memo}
            onChange={setMemo}
            placeholder="예: 네이버 예약번호"
            maxLength={500}
          />
        </div>
      </div>
      <div className="flex shrink-0 flex-col gap-2 border-t border-rule px-5 pt-3 pb-[calc(20px+env(safe-area-inset-bottom))] lg:flex-row lg:items-center lg:gap-4 lg:px-7 lg:pb-5.5">
        <div className="text-small text-ink-sub lg:flex-1">
          <b aria-live="polite" className="block text-body text-ink">
            {room.name} ·{' '}
            {isCalendarOpen
              ? '날짜를 골라 주세요'
              : `${dayLabel(date)} ${
                  range
                    ? `${hourRangeLabel(range.from, range.to)} · ${range.to - range.from}시간`
                    : '· 시간을 골라 주세요'
                }`}
          </b>
          {/* 이 줄은 바뀔 때마다 읽지 않는다 (이름을 칠 때마다 다시 읽지 않게). 시간·몇 시간은 윗줄이 읽어 준다 */}
          <p>
            {SOURCE_LABEL[source]} · {name.trim() || '이름 없음'}
            {range && ` · ${formatWon(room.hourlyRate * (range.to - range.from))}`}
          </p>
        </div>
        <Button variant="outline" className="hidden lg:inline-flex" onClick={onDone}>
          닫기
        </Button>
        <Button
          size="cta"
          className="lg:h-control lg:w-auto"
          disabled={!canSave}
          onClick={handleSave}
        >
          {save.isPending && <LoaderCircle aria-hidden className="size-5 animate-spin" />}
          확정으로 저장
        </Button>
      </div>
    </>
  );
}

/** `7일 (월)` */
function dayLabel(date: KstDate): string {
  return `${Number(date.slice(8))}일 (${WEEKDAY_SHORT[weekdayOf(date)]})`;
}

function ChipLabel({ main, sub }: { main: string; sub?: string | undefined }) {
  return (
    <>
      {main}
      {sub && <span className="text-caption font-medium opacity-75">{sub}</span>}
    </>
  );
}

function TextField({
  label,
  value,
  onChange,
  placeholder,
  maxLength,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  maxLength: number;
}) {
  return (
    <label className="block min-w-0">
      <span className="text-caption text-ink-muted">{label}</span>
      <input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        maxLength={maxLength}
        className="block h-touch-min w-full min-w-0 scroll-mb-28 border-0 border-b border-field-border bg-transparent p-0 text-body text-ink placeholder:text-ink-muted focus:border-b-2 focus:border-ink focus:outline-none"
      />
    </label>
  );
}
