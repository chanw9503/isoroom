import { Dialog } from '@base-ui/react/dialog';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { CircleAlert, LoaderCircle, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

import { POLICY } from '@shared/constants/policy-defaults';
import { QUICK_SOURCES, QUICK_STATUSES } from '@shared/schemas/admin';
import { addDays, todayOf, type KstDate } from '@shared/time/kst';

import { ApiError } from '@client/api/api-client';
import { roomQueries } from '@client/api/queries/room-queries';
import { DateCalendar } from '@client/shared/components/date-calendar';
import { Button, buttonVariants } from '@client/shared/ui/button';
import { useClock } from '@client/shared/hooks/use-clock';
import { FIRST_HOUR } from '@client/shared/lib/booking-window';
import { rangeHours, type HourRange } from '@client/shared/lib/hour-range';
import { dateLabel } from '@client/shared/lib/kst-format';
import { formatWon } from '@client/shared/lib/money';

import { adminQueries } from '../api/admin-queries';
import { QUICK_HANDLED, useQuickBooking } from '../hooks/use-quick-booking';
import { useQuickBookingStore, type QuickDraft } from '../stores/quick-booking-store';
import { boardRows, firstFreeSlot, rangeClashes, stepRange } from '../utils/board';
import { SOURCE_LABEL } from '../utils/format';
import { hourRangeLabel, quickDateRange, QUICK_WINDOW_DAYS, quickRooms } from '../utils/quick';
import { ChoiceChips } from './choice-chips';
import { HourStepper } from './hour-stepper';
import { QuickTextField } from './quick-text-field';

type QuickSource = (typeof QUICK_SOURCES)[number];
type QuickStatus = (typeof QUICK_STATUSES)[number];

const STATUS_LABEL: Record<QuickStatus, string> = {
  confirmed: '입금 받음 (확정)',
  pending_payment: '입금 기다림',
};
const STATUS_OPTIONS = QUICK_STATUSES.map((value) => ({ value, label: STATUS_LABEL[value] }));
type DateChoice = 'today' | 'tomorrow' | 'other';

/** 서버가 저장을 막았을 때 창 안에 띄우는 사장님용 안내 (찬 시간은 따로 안내한다) */
type Notice = Exclude<(typeof QUICK_HANDLED)[number], 'SLOT_TAKEN'>;
const NOTICE: Record<Notice, string> = {
  PENDING_LIMIT:
    '이 번호로 입금 대기 중인 예약이 이미 있어요. 확정하거나 취소한 뒤 다시 저장해 주세요.',
  BOOKING_CLOSED: `시작 ${POLICY.paymentBeforeStartMinutes}분 전이 지나 입금 대기로는 저장할 수 없어요. 입금을 받았다면 확정으로 저장해 주세요.`,
  VALIDATION: '입력한 내용을 다시 확인해 주세요.',
};
const isNotice = (code: string): code is Notice => code in NOTICE;

const SOURCE_OPTIONS = QUICK_SOURCES.map((value) => ({ value, label: SOURCE_LABEL[value] }));

export type QuickEntryFormProps = {
  /** 저장되면: 새 예약 번호와 알림 문구 (되돌리기 알림은 창 바깥이 띄운다) */
  onSaved: (bookingId: string, message: string) => void;
};

/**
 * 예약판 위 빠른 입력 (ADR 33). 고른 범위는 store에 두어 판의 검은 막대와 함께 움직인다.
 * 겹침은 판과 같은 계산으로 미리 막고, 저장할 수 있는지는 서버가 다시 판정한다 (절대 규칙 3).
 * 금액은 보여주기만 하고 보내지 않는다.
 */
export function QuickEntryForm({ onSaved }: QuickEntryFormProps) {
  const clock = useClock();
  const today = todayOf(clock);
  const draft = useQuickBookingStore((s) => s.draft);
  const isFromBoard = useQuickBookingStore((s) => s.isFromBoard);
  const setDraft = useQuickBookingStore((s) => s.setDraft);

  const [isCalendarOpen, setIsCalendarOpen] = useState(false);
  const [source, setSource] = useState<QuickSource>('naver');
  const [status, setStatus] = useState<QuickStatus>('confirmed');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const isPending = status === 'pending_payment';
  const [memo, setMemo] = useState('');
  const [slotTaken, setSlotTaken] = useState<QuickDraft | null>(null);
  const isSubmitting = useRef(false);
  const slotTakenRef = useRef<HTMLDivElement>(null);

  const roomList = useQuery(roomQueries.list());
  const date = draft?.date ?? today;
  const day = useQuery({ ...adminQueries.byDate(date), placeholderData: keepPreviousData });
  const save = useQuickBooking();
  const rooms = quickRooms(roomList.data?.rooms ?? []);

  // 버튼·탭으로 열면 지금부터 처음 빈 연습실 칸을 고른다. 오늘 없으면 내일 10시
  const isFirstPickNeeded = draft === null && rooms.length > 0 && day.data !== undefined;
  useEffect(() => {
    const firstRoom = rooms[0];
    if (!isFirstPickNeeded || !day.data || !firstRoom) return;
    const free = firstFreeSlot(boardRows(rooms, day.data.bookings, today, clock));
    setDraft(
      free
        ? { date: today, roomId: free.roomId, from: free.hour, to: free.hour + 1 }
        : { date: addDays(today, 1), roomId: firstRoom.id, from: FIRST_HOUR, to: FIRST_HOUR + 1 },
    );
  }, [isFirstPickNeeded, day.data, rooms, today, clock, setDraft]);

  // 방금 찬 시간 안내가 뜨면 포커스를 옮긴다 (저장 버튼이 막혀 포커스가 사라지지 않게)
  useEffect(() => {
    if (slotTaken) slotTakenRef.current?.focus();
  }, [slotTaken]);

  const room = draft ? rooms.find((r) => r.id === draft.roomId) : undefined;
  const isFresh = day.data !== undefined && !day.isPlaceholderData;
  const row = room && day.data ? boardRows([room], day.data.bookings, date, clock)[0] : undefined;
  const isSameAsTaken =
    slotTaken !== null &&
    draft !== null &&
    slotTaken.date === draft.date &&
    slotTaken.roomId === draft.roomId &&
    slotTaken.from === draft.from &&
    slotTaken.to === draft.to;
  const isClash = !!(row && draft && isFresh && rangeClashes(row, draft));
  // 마지막 저장 실패는 save.error에 있다. 연락처 오류는 칸 아래, 나머지는 창 안 안내로
  const saveError = save.error instanceof ApiError ? save.error : null;
  const isPhoneInvalid = saveError?.code === 'VALIDATION' && !!saveError.fields?.phone;
  const notice = saveError && !isPhoneInvalid && isNotice(saveError.code) ? saveError.code : null;

  function change(next: Partial<QuickDraft>) {
    if (!draft) return;
    setDraft({ ...draft, ...next });
  }

  function handleDate(choice: DateChoice) {
    if (choice === 'other') {
      setIsCalendarOpen(true);
      return;
    }
    setIsCalendarOpen(false);
    change({ date: choice === 'today' ? today : addDays(today, 1) });
  }

  function handleStep(edge: keyof HourRange, delta: number) {
    if (!draft) return;
    change(stepRange(draft, edge, delta));
  }

  function handleSave() {
    if (!room || !draft || isSubmitting.current) return;
    isSubmitting.current = true;
    const picked = draft;
    const trimmedName = name.trim();
    const trimmedMemo = memo.trim();
    const trimmedPhone = phone.trim();
    save.mutate(
      {
        roomId: picked.roomId,
        date: picked.date,
        hours: rangeHours(picked),
        source,
        ...(trimmedName && { name: trimmedName }),
        ...(trimmedMemo && { memo: trimmedMemo }),
        // 입금 대기의 기한·입금자명은 서버가 정한다 (보내지 않는다)
        ...(isPending && { phone: trimmedPhone, status }),
      },
      {
        onSuccess: (booking) => {
          onSaved(
            booking.id,
            `${room.name} · ${Number(picked.date.slice(8))}일 ${hourRangeLabel(picked.from, picked.to)} ${isPending ? '입금 대기로 ' : ''}저장했어요`,
          );
        },
        onError: (error) => {
          if (error instanceof ApiError && error.code === 'SLOT_TAKEN') setSlotTaken(picked);
        },
        onSettled: () => {
          isSubmitting.current = false;
        },
      },
    );
  }

  const memoField = (
    <QuickTextField
      label="메모 (선택)"
      value={memo}
      onChange={setMemo}
      placeholder="예: 네이버 예약번호"
      maxLength={500}
    />
  );

  const header = (
    <div className="flex shrink-0 items-center justify-between gap-2 px-5 pt-3.5 lg:px-4 lg:pt-3">
      <Dialog.Title className="truncate text-[17px] leading-6 font-bold">
        <span className="sr-only">빠른 입력{room && ':'}</span>
        {room && ` ${room.name} · ${dateLabel(date)}`}
      </Dialog.Title>
      <Dialog.Close
        aria-label="닫기"
        className={buttonVariants({
          variant: 'ghost',
          size: 'icon',
          className: '-mr-2.5 text-ink',
        })}
      >
        <X aria-hidden className="size-5" />
      </Dialog.Close>
    </div>
  );

  if (roomList.isError || (day.isError && !day.data)) {
    return (
      <>
        {header}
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
      </>
    );
  }
  if (roomList.data && rooms.length === 0) {
    return (
      <>
        {header}
        <p className="px-5 py-10 text-center text-sub text-ink-sub">
          빠른 입력할 수 있는 방이 없어요
        </p>
      </>
    );
  }
  if (!room || !draft) {
    return (
      <>
        {header}
        <p className="px-5 py-10 text-center text-sub text-ink-muted">불러오는 중…</p>
      </>
    );
  }

  const dateWindow = quickDateRange(clock);
  const dateChoice: DateChoice = isCalendarOpen
    ? 'other'
    : date === today
      ? 'today'
      : date === addDays(today, 1)
        ? 'tomorrow'
        : 'other';
  const hours = draft.to - draft.from;
  /** 입금 대기는 입금자명과 연락에 이름·연락처가 꼭 있어야 한다 (서버도 다시 확인) */
  const hasPendingFields = !isPending || (name.trim() !== '' && phone.trim() !== '');
  const canSave =
    !isCalendarOpen && isFresh && !isClash && !isSameAsTaken && hasPendingFields && !save.isPending;

  return (
    <>
      {header}
      <form
        className="flex min-h-0 flex-1 flex-col"
        onSubmit={(event) => {
          event.preventDefault();
          if (canSave) handleSave();
        }}
      >
        <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto px-5 pt-2 pb-3 lg:px-4">
          {!isFromBoard && (
            <ChoiceChips
              label="방"
              value={room.id}
              onChange={(roomId) => change({ roomId })}
              options={rooms.map((r) => ({ value: r.id, label: r.name }))}
            />
          )}
          <ChoiceChips<DateChoice>
            label="날짜"
            value={dateChoice}
            onChange={handleDate}
            onReselect={(choice) => {
              if (choice === 'other') setIsCalendarOpen(true);
            }}
            options={[
              { value: 'today', label: '오늘' },
              { value: 'tomorrow', label: '내일' },
              {
                value: 'other',
                label: dateChoice === 'other' && !isCalendarOpen ? dateLabel(date) : '다른 날',
              },
            ]}
          />
          {isCalendarOpen && (
            <DateCalendar
              selectable={Array.from({ length: QUICK_WINDOW_DAYS }, (_, i) =>
                addDays(dateWindow.first, i),
              )}
              selected={date}
              onSelect={(next: KstDate) => {
                setIsCalendarOpen(false);
                change({ date: next });
              }}
            />
          )}
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
            <HourStepper
              edge="from"
              label="시작"
              hour={draft.from}
              canEarlier={draft.from > FIRST_HOUR}
              canLater={draft.from < draft.to - 1}
              onStep={handleStep}
            />
            <span aria-hidden className="text-ink-muted">
              ~
            </span>
            <HourStepper
              edge="to"
              label="끝"
              hour={draft.to}
              canEarlier={draft.to - 1 > draft.from}
              canLater={draft.to < POLICY.closeHour}
              onStep={handleStep}
            />
            <p aria-live="polite" className="text-small font-semibold text-ink-sub tabular-nums">
              {hours}시간 · {formatWon(room.hourlyRate * hours)}
            </p>
          </div>
          {isSameAsTaken ? (
            <div
              ref={slotTakenRef}
              role="alert"
              tabIndex={-1}
              className="flex items-start gap-2 rounded-lg bg-status-held-bg px-3 py-2.5 text-small font-semibold text-status-held-ink"
            >
              <CircleAlert aria-hidden className="mt-0.5 size-4.5 shrink-0" />
              {hourRangeLabel(draft.from, draft.to)}에 방금 다른 예약이 들어왔어요. 손님께 다른
              시간을 여쭤 주세요.
            </div>
          ) : (
            isClash && (
              <div
                role="alert"
                className="flex items-center gap-2 rounded-lg bg-danger/8 px-3 py-2.5 text-small font-semibold text-danger"
              >
                <CircleAlert aria-hidden className="size-4.5 shrink-0" />
                이미 있는 예약과 겹쳐요. 시간을 바꿔 주세요.
              </div>
            )
          )}
          <ChoiceChips
            label="어디서 받은 예약인가요?"
            value={source}
            onChange={setSource}
            options={SOURCE_OPTIONS}
          />
          <div>
            <ChoiceChips
              label="입금"
              value={status}
              onChange={(next) => {
                setStatus(next);
                save.reset();
              }}
              options={STATUS_OPTIONS}
            />
            {isPending && (
              <p className="mt-1.5 text-caption text-ink-muted">
                {POLICY.paymentWindowMinutes / 60}시간 안에 입금 확인이 없으면 자동 취소돼요.
              </p>
            )}
          </div>
          {/* 입금 대기면 이름·연락처가 한 줄 (입금자명과 연락에 필요), 메모는 아래 */}
          <div className="grid grid-cols-[1fr_1.4fr] gap-3">
            <QuickTextField
              label={isPending ? '이름' : '이름 (선택)'}
              value={name}
              onChange={setName}
              placeholder="손님 이름"
              maxLength={30}
              autoComplete="off"
              required={isPending}
            />
            {isPending ? (
              <QuickTextField
                label="연락처"
                type="tel"
                value={phone}
                onChange={(next) => {
                  setPhone(next);
                  if (isPhoneInvalid) save.reset();
                }}
                placeholder="010-0000-0000"
                maxLength={30}
                autoComplete="off"
                required
                error={isPhoneInvalid ? '연락처를 다시 확인해 주세요' : undefined}
              />
            ) : (
              memoField
            )}
          </div>
          {isPending && memoField}
          {isPending && !hasPendingFields && (
            <p className="text-caption text-ink-muted">이름과 연락처를 넣으면 저장할 수 있어요</p>
          )}
          {notice && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-lg bg-danger/8 px-3 py-2.5 text-small font-semibold text-danger"
            >
              <CircleAlert aria-hidden className="mt-0.5 size-4.5 shrink-0" />
              {NOTICE[notice]}
            </div>
          )}
        </div>
        <div className="flex shrink-0 gap-2 border-t border-rule px-5 pt-3 pb-[calc(16px+env(safe-area-inset-bottom))] lg:justify-end lg:px-4 lg:pb-3">
          <Dialog.Close
            type="button"
            className={buttonVariants({ variant: 'outline', className: 'flex-1 lg:flex-none' })}
          >
            취소
          </Dialog.Close>
          <Button type="submit" className="flex-2 lg:flex-none" disabled={!canSave}>
            {save.isPending && <LoaderCircle aria-hidden className="size-4.5 animate-spin" />}
            {isPending ? '입금 대기로 저장' : '확정으로 저장'}
          </Button>
        </div>
      </form>
    </>
  );
}
