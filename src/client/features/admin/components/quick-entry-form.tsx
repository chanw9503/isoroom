import { Dialog } from '@base-ui/react/dialog';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { ChevronDown, CircleAlert, LoaderCircle, X } from 'lucide-react';
import { useEffect, useId, useRef, useState } from 'react';
import { flushSync } from 'react-dom';

import { POLICY } from '@shared/constants/policy-defaults';
import { QUICK_SOURCES } from '@shared/schemas/admin';
import { addDays, todayOf, type KstDate } from '@shared/time/kst';

import { ApiError } from '@client/api/api-client';
import { roomQueries } from '@client/api/queries/room-queries';
import { DateCalendar } from '@client/shared/components/date-calendar';
import { Button, buttonVariants } from '@client/shared/ui/button';
import { cn } from '@client/shared/lib/cn';
import { useClock } from '@client/shared/hooks/use-clock';
import { useIsDesktop } from '@client/shared/hooks/use-is-desktop';
import { FIRST_HOUR } from '@client/shared/lib/booking-window';
import { nextRange, rangeHours } from '@client/shared/lib/hour-range';
import { dateLabel } from '@client/shared/lib/kst-format';
import { formatWon } from '@client/shared/lib/money';

import { adminQueries } from '../api/admin-queries';
import { QUICK_HANDLED, useQuickBooking } from '../hooks/use-quick-booking';
import { useQuickBookingStore, type QuickDraft } from '../stores/quick-booking-store';
import { boardRows, firstFreeSlot, pickedHourCells, rangeClashes } from '../utils/board';
import { SOURCE_LABEL } from '../utils/format';
import type { ApprovalCell } from '../utils/inquiry';
import { hourRangeLabel, quickDateRange, QUICK_WINDOW_DAYS, quickRooms } from '../utils/quick';
import { ApprovalHourGrid } from './approval-hour-grid';
import { ChoiceChips } from './choice-chips';
import { PaidSwitch } from './paid-switch';
import { QuickFieldRow } from './quick-field-row';
import { QuickTextField } from './quick-text-field';

type QuickSource = (typeof QUICK_SOURCES)[number];
/** 펼친 줄 (한 번에 하나) */
type OpenRow = 'date' | 'time' | 'room' | 'source';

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
 * 예약 넣기 창 (ADR 33, 시안 L1~L6). 맨 위에 무엇을 넣는지(방·날짜·시간·금액)를 크게 보이고,
 * 나머지는 "이름표 + 값" 한 줄씩. 날짜·시간·방·받은 곳은 줄을 누르면 그 자리에서 펼쳐진다.
 * 고른 범위는 store에 두어 판의 검은 막대와 함께 움직인다.
 * 겹침은 판과 같은 계산으로 미리 막고, 저장할 수 있는지는 서버가 다시 판정한다 (절대 규칙 3).
 * 금액은 보여주기만 하고 보내지 않는다.
 */
export function QuickEntryForm({ onSaved }: QuickEntryFormProps) {
  const isDesktop = useIsDesktop();
  const clock = useClock();
  const today = todayOf(clock);
  const pickerId = useId();
  const draft = useQuickBookingStore((s) => s.draft);
  const isFromBoard = useQuickBookingStore((s) => s.isFromBoard);
  const setDraft = useQuickBookingStore((s) => s.setDraft);

  const [openRow, setOpenRow] = useState<OpenRow | null>(null);
  /** 시간칸을 펼친 뒤 첫 누름은 시작, 다음 누름은 끝 ("시작 칸, 끝 칸 순서로") */
  const [isAwaitingStart, setIsAwaitingStart] = useState(true);
  /** 시간칸을 누른 결과 안내 (사이에 찬 칸이 있어 다시 골랐을 때) */
  const [hourNote, setHourNote] = useState<string | null>(null);
  /** 고른 뒤 초점을 돌려줄 줄 버튼 */
  const rowRefs = useRef<Partial<Record<OpenRow, HTMLButtonElement | null>>>({});
  /** PC에서 판의 칸으로 열면 날짜·시간·방은 판에서 고르므로 접어 둔다 ("바꾸기"로 펼친다) */
  const [isPickerShown, setIsPickerShown] = useState(!(isDesktop && isFromBoard));
  const [source, setSource] = useState<QuickSource>('naver');
  const [isPaid, setIsPaid] = useState(true);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const isPending = !isPaid;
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

  function toggleRow(row: OpenRow) {
    const isOpening = openRow !== row;
    setOpenRow(isOpening ? row : null);
    if (isOpening && row === 'time') {
      setIsAwaitingStart(true);
      setHourNote(null);
    }
  }

  /** 펼친 칸에서 고른 뒤: 접고 그 줄 버튼으로 초점을 돌린다 (사라진 칸에 있던 초점이 창 맨 위로 튀지 않게) */
  function closeRow(row: OpenRow) {
    setOpenRow(null);
    rowRefs.current[row]?.focus();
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
        ...(isPending && { phone: trimmedPhone, status: 'pending_payment' as const }),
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

  const header = isDesktop ? (
    <div className="absolute top-1.5 right-1.5 z-1">
      <Dialog.Close
        aria-label="닫기"
        className={buttonVariants({ variant: 'ghost', size: 'icon', className: 'text-ink-sub' })}
      >
        <X aria-hidden className="size-5" />
      </Dialog.Close>
    </div>
  ) : (
    <div className="grid shrink-0 grid-cols-[1fr_auto_1fr] items-center px-2 pt-2">
      <Dialog.Close
        className={cn(
          buttonVariants({ variant: 'ghost' }),
          'justify-self-start px-2 text-body font-normal text-ink-sub',
        )}
      >
        취소
      </Dialog.Close>
      <span aria-hidden className="text-body font-bold">
        예약 넣기
      </span>
    </div>
  );

  /** 맨 위 요약: 방(작게), 날짜, 시간(크게). 창 이름은 "예약 넣기: 방 · 날짜", 시간·금액은 창 설명 */
  const title = (
    <Dialog.Title className="m-0 min-w-0">
      <span className="sr-only">{room ? '예약 넣기:' : '예약 넣기'}</span>
      {room && (
        <>
          {' '}
          <span className="block text-small font-medium text-ink-muted">{room.name}</span>{' '}
          <span className="sr-only">·</span>{' '}
          <span className="mt-2 block text-[22px] leading-[1.4] font-bold tracking-[-0.4px] lg:text-[20px]">
            {dateLabel(date)}
          </span>
        </>
      )}
    </Dialog.Title>
  );

  if (roomList.isError || (day.isError && !day.data)) {
    return (
      <>
        {header}
        <div className="px-4">{title}</div>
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
        <div className="px-4">{title}</div>
        <p className="px-5 py-10 text-center text-sub text-ink-sub">
          예약을 넣을 수 있는 방이 없어요
        </p>
      </>
    );
  }
  if (!room || !draft) {
    return (
      <>
        {header}
        <div className="px-4">{title}</div>
        <p className="px-5 py-10 text-center text-sub text-ink-muted">불러오는 중…</p>
      </>
    );
  }

  const dateWindow = quickDateRange(clock);
  const hours = draft.to - draft.from;
  /** 입금 대기는 입금자명과 연락에 이름·연락처가 꼭 있어야 한다 (서버도 다시 확인) */
  const hasPendingFields = !isPending || (name.trim() !== '' && phone.trim() !== '');
  const canSave = isFresh && !isClash && !isSameAsTaken && hasPendingFields && !save.isPending;
  const hourCells = row ? pickedHourCells(row.cells, draft) : [];

  function handleHourTap(cell: ApprovalCell) {
    if (!draft || cell.state !== 'free') return;
    const single = { from: cell.hour, to: cell.hour + 1 };
    if (isAwaitingStart) {
      change(single);
      setIsAwaitingStart(false);
      setHourNote(null);
      return;
    }
    const open = new Set(hourCells.filter((c) => c.state === 'free').map((c) => c.hour));
    const result = nextRange(draft, cell.hour, open);
    if (result.blocked || !result.range) {
      // 사이에 찬 칸이 있으면 누른 칸부터 다시 시작한다
      change(single);
      setHourNote(result.blocked ? '사이에 찬 시간이 있어 누른 칸부터 다시 골랐어요' : null);
      return;
    }
    change(result.range);
    setIsAwaitingStart(true);
    setHourNote(null);
  }

  const pickerRows = (
    <div className="border-t border-rule">
      <QuickFieldRow
        label="날짜"
        value={dateLabel(date)}
        isOpen={openRow === 'date'}
        controls={`${pickerId}-date`}
        onToggle={() => toggleRow('date')}
        ref={(el) => {
          rowRefs.current.date = el;
        }}
      />
      {openRow === 'date' && (
        <div id={`${pickerId}-date`} className="border-b border-rule px-4 py-2">
          <DateCalendar
            selectable={Array.from({ length: QUICK_WINDOW_DAYS }, (_, i) =>
              addDays(dateWindow.first, i),
            )}
            selected={date}
            onSelect={(next: KstDate) => {
              change({ date: next });
              closeRow('date');
            }}
          />
        </div>
      )}
      <QuickFieldRow
        label="시간"
        value={hourRangeLabel(draft.from, draft.to)}
        isOpen={openRow === 'time'}
        controls={`${pickerId}-time`}
        onToggle={() => toggleRow('time')}
        ref={(el) => {
          rowRefs.current.time = el;
        }}
      />
      {openRow === 'time' && (
        <div id={`${pickerId}-time`} className="border-b border-rule px-4 py-3">
          <ApprovalHourGrid
            cells={hourCells}
            isStale={day.isPlaceholderData}
            isCompact
            describedBy={`${pickerId}-time-hint`}
            onTap={handleHourTap}
          />
          <div className="mt-2 flex items-center justify-between gap-3 text-caption text-ink-muted">
            <p id={`${pickerId}-time-hint`} aria-live="polite">
              {hourNote ?? (isAwaitingStart ? '시작 칸을 눌러요' : '끝 칸을 눌러요')}
            </p>
            <span className="flex shrink-0 items-center gap-1">
              <span
                aria-hidden
                className="size-3 rounded-[3px] bg-[repeating-linear-gradient(135deg,var(--color-rule)_0_2px,var(--color-surface)_2px_5px)]"
              />
              예약 있음
            </span>
          </div>
        </div>
      )}
      <QuickFieldRow
        label="방"
        value={room.name}
        isOpen={openRow === 'room'}
        controls={`${pickerId}-room`}
        onToggle={() => toggleRow('room')}
        ref={(el) => {
          rowRefs.current.room = el;
        }}
      />
      {openRow === 'room' && (
        <div id={`${pickerId}-room`} className="border-b border-rule px-4 py-3">
          <ChoiceChips
            label="방"
            isLabelHidden
            value={room.id}
            onChange={(roomId) => {
              change({ roomId });
              closeRow('room');
            }}
            options={rooms.map((r) => ({ value: r.id, label: r.name }))}
          />
        </div>
      )}
    </div>
  );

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
        <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">
          <div className="flex items-start gap-2 px-4 pt-1 pb-5 lg:pt-5 lg:pr-14">
            <div className="min-w-0 flex-1">
              {title}
              <Dialog.Description className="m-0">
                <span className="block text-[22px] leading-[1.4] font-bold tracking-[-0.4px] tabular-nums lg:text-[20px]">
                  {hourRangeLabel(draft.from, draft.to)}
                </span>{' '}
                <span aria-live="polite" className="mt-2 block text-sub text-ink-sub tabular-nums">
                  {hours}시간 · {formatWon(room.hourlyRate * hours)}
                </span>
              </Dialog.Description>
            </div>
            {!isPickerShown && (
              <button
                type="button"
                aria-label="날짜·시간·방 바꾸기"
                onClick={() => {
                  flushSync(() => setIsPickerShown(true));
                  rowRefs.current.date?.focus();
                }}
                className="mt-5 flex h-touch-min shrink-0 items-center gap-1 rounded-md px-2 text-small font-semibold text-ink-sub hover:bg-surface focus-visible:outline-2 focus-visible:outline-ink"
              >
                바꾸기
                <ChevronDown aria-hidden className="size-4" />
              </button>
            )}
          </div>
          {isSameAsTaken ? (
            <div
              ref={slotTakenRef}
              role="alert"
              tabIndex={-1}
              className="mx-4 mb-3 flex items-start gap-2 rounded-lg bg-status-held-bg px-3 py-2.5 text-small font-semibold text-status-held-ink"
            >
              <CircleAlert aria-hidden className="mt-0.5 size-4.5 shrink-0" />
              {hourRangeLabel(draft.from, draft.to)}에 방금 다른 예약이 들어왔어요. 손님께 다른
              시간을 여쭤 주세요.
            </div>
          ) : (
            isClash && (
              <div
                role="alert"
                className="mx-4 mb-3 flex items-center gap-2 rounded-lg bg-danger/8 px-3 py-2.5 text-small font-semibold text-danger"
              >
                <CircleAlert aria-hidden className="size-4.5 shrink-0" />
                이미 있는 예약과 겹쳐요. 시간을 바꿔 주세요.
              </div>
            )
          )}
          {isPickerShown && (
            <>
              {pickerRows}
              <div aria-hidden className="h-2.5 shrink-0 bg-surface" />
            </>
          )}
          <div className={isPickerShown ? undefined : 'border-t border-rule'}>
            <QuickFieldRow
              label="받은 곳"
              value={SOURCE_LABEL[source]}
              isOpen={openRow === 'source'}
              controls={`${pickerId}-source`}
              onToggle={() => toggleRow('source')}
              ref={(el) => {
                rowRefs.current.source = el;
              }}
            />
            {openRow === 'source' && (
              <div id={`${pickerId}-source`} className="border-b border-rule px-4 py-3">
                <ChoiceChips
                  label="받은 곳"
                  isLabelHidden
                  value={source}
                  onChange={(next) => {
                    setSource(next);
                    closeRow('source');
                  }}
                  options={SOURCE_OPTIONS}
                />
              </div>
            )}
            <PaidSwitch
              isPaid={isPaid}
              onChange={(next) => {
                setIsPaid(next);
                save.reset();
              }}
              pendingNote={`입금 대기로 저장돼요. ${POLICY.paymentWindowMinutes / 60}시간 안에 입금 확인이 없으면 자동 취소돼요.`}
            />
            <QuickTextField
              label="이름"
              value={name}
              onChange={setName}
              placeholder={isPending ? '손님 이름' : '선택'}
              maxLength={30}
              autoComplete="off"
              enterKeyHint={isPending ? 'next' : 'done'}
              required={isPending}
            />
            {isPending && (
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
                enterKeyHint="done"
                required
                error={isPhoneInvalid ? '연락처를 다시 확인해 주세요' : undefined}
              />
            )}
            <QuickTextField
              label="메모"
              value={memo}
              onChange={setMemo}
              placeholder="선택"
              maxLength={500}
              enterKeyHint="done"
            />
          </div>
          {notice && (
            <div
              role="alert"
              className="mx-4 mt-3 flex items-start gap-2 rounded-lg bg-danger/8 px-3 py-2.5 text-small font-semibold text-danger"
            >
              <CircleAlert aria-hidden className="mt-0.5 size-4.5 shrink-0" />
              {NOTICE[notice]}
            </div>
          )}
        </div>
        <div className="flex shrink-0 flex-col gap-2 px-4 pt-3 pb-[calc(16px+env(safe-area-inset-bottom))] lg:flex-row lg:items-center lg:justify-end lg:gap-3 lg:border-t lg:border-rule lg:pb-4">
          {/* 저장이 막힌 이유는 버튼 바로 옆에 둔다 (스크롤 밖에 숨지 않게) */}
          {isPending && !hasPendingFields && (
            <p className="text-center text-caption text-ink-muted lg:mr-auto lg:text-left">
              이름과 연락처를 넣으면 저장할 수 있어요
            </p>
          )}
          <Button
            type="submit"
            size="cta"
            className="lg:h-control lg:w-auto lg:px-7 lg:text-body"
            disabled={!canSave}
          >
            {save.isPending && <LoaderCircle aria-hidden className="size-4.5 animate-spin" />}
            {isPending ? '입금 대기로 저장' : '저장'}
          </Button>
        </div>
      </form>
    </>
  );
}
