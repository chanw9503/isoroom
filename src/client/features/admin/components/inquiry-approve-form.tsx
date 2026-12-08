import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { Check, CircleAlert, Info, LoaderCircle } from 'lucide-react';
import { useEffect, useId, useRef, useState, type ReactNode } from 'react';

import type { AdminBooking, AdminInquiry, ApprovedInquiry } from '@shared/schemas/admin';
import { addDays, type KstDate } from '@shared/time/kst';

import { ApiError } from '@client/api/api-client';
import { DateCalendar } from '@client/shared/components/date-calendar';
import { Button } from '@client/shared/ui/button';
import { cn } from '@client/shared/lib/cn';
import { useClock } from '@client/shared/hooks/use-clock';
import { nextRange, type HourRange } from '@client/shared/lib/hour-range';
import { dateLabel, deadlineLabel } from '@client/shared/lib/kst-format';
import { formatWon } from '@client/shared/lib/money';

import { adminQueries } from '../api/admin-queries';
import { APPROVE_HANDLED, useApproveInquiry } from '../hooks/use-inquiry-decision';
import {
  approvalBlock,
  approvalCells,
  cleanupRange,
  depositDeadlinePreview,
  digitsAmount,
  hallHourCells,
  type ApprovalCell,
} from '../utils/inquiry';
import { hourRangeLabel, quickDateRange, QUICK_WINDOW_DAYS, takenLabel } from '../utils/quick';
import { ApprovalHourGrid } from './approval-hour-grid';
import { QuickFieldRow } from './quick-field-row';

export type InquiryApproveFormProps = {
  inquiry: AdminInquiry;
  /** 방 요금 (금액을 미리 채울 때만 쓴다. 승인 금액은 사장님이 정한다) */
  hourlyRate: number;
  /** 승인할 내용 아래에 둘 문의 내용 (손님이 쓴 것) */
  about: ReactNode;
  onApproved: (result: ApprovedInquiry) => void;
  onReject: () => void;
};

/** 서버가 막았을 때 폼 위에 띄우는 안내 */
type ServerNotice = (typeof APPROVE_HANDLED)[number];

const SERVER_NOTICE: Record<ServerNotice, string> = {
  SLOT_TAKEN: '방금 다른 예약이 들어왔어요. 시간칸을 새로 받았어요. 다른 시간을 골라 주세요.',
  BOOKING_CLOSED: '시작이 1시간도 안 남아 승인할 수 없어요',
  PENDING_LIMIT:
    '이 손님은 입금 대기 중인 예약이 이미 있어요. 그 예약이 확정되거나 끝난 뒤 승인할 수 있어요.',
  INVALID_STATE: '이미 처리됐거나 개인정보가 지워진 문의예요. 목록을 새로 받았어요.',
};

/**
 * 아트홀 승인 폼 (시안 L7·L8·L11). 맨 위에 승인할 날짜·시간·금액을 크게, 그 아래 문의 내용,
 * 그 아래 날짜·시간·금액 줄 (예약 넣기 창과 같은 "이름표 + 값" 줄). 시간 줄은 처음부터 펼쳐 둔다.
 * 날짜·시간은 희망값, 금액은 방 요금 × 시간으로 채워 둔다.
 * 금액은 고치기 전까지 시간을 따라 바뀐다. 승인할 수 있는지는 서버가 다시 판정한다 (절대 규칙 3).
 */
export function InquiryApproveForm({
  inquiry,
  hourlyRate,
  about,
  onApproved,
  onReject,
}: InquiryApproveFormProps) {
  const clock = useClock();
  const id = useId();
  const [isTimeOpen, setIsTimeOpen] = useState(true);
  const dateWindow = quickDateRange(clock);
  const [date, setDate] = useState<KstDate>(inquiry.desiredDate);
  const [isCalendarOpen, setIsCalendarOpen] = useState(false);
  const [range, setRange] = useState<HourRange | null>({
    from: inquiry.desiredStartHour,
    to: inquiry.desiredEndHour,
  });
  const [amount, setAmount] = useState<number | null>(
    hourlyRate * (inquiry.desiredEndHour - inquiry.desiredStartHour),
  );
  const [isAmountEdited, setIsAmountEdited] = useState(false);
  const [hasHoursChangedAfterEdit, setHasHoursChangedAfterEdit] = useState(false);
  const [shownTaken, setShownTaken] = useState<AdminBooking | null>(null);
  const [notice, setNotice] = useState<ServerNotice | null>(null);
  const isSubmitting = useRef(false);
  const noticeRef = useRef<HTMLDivElement>(null);
  const dateRowRef = useRef<HTMLButtonElement>(null);

  // 서버 안내가 뜨면 포커스를 옮긴다 (승인 버튼이 막혀 포커스가 사라지지 않게)
  useEffect(() => {
    if (notice) noticeRef.current?.focus();
  }, [notice]);

  const day = useQuery({ ...adminQueries.byDate(date), placeholderData: keepPreviousData });
  const approve = useApproveInquiry();

  const cells = day.data
    ? approvalCells(hallHourCells(day.data.bookings, inquiry.roomId, date, clock), range)
    : [];
  const block = approvalBlock({ cells, range, date, amount, clock });
  const cleanup = range ? cleanupRange(range) : null;
  const hours = range ? range.to - range.from : 0;
  const canApprove =
    !block && !isCalendarOpen && !approve.isPending && !day.isPlaceholderData && day.isSuccess;

  function changeRange(next: HourRange | null) {
    setRange(next);
    setShownTaken(null);
    setNotice(null);
    const nextHours = next ? next.to - next.from : 0;
    if (!isAmountEdited) {
      setAmount(hourlyRate * nextHours);
    } else if (nextHours !== hours) {
      setHasHoursChangedAfterEdit(true);
    }
  }

  function handleTap(cell: ApprovalCell) {
    if (cell.state === 'past') return;
    if (cell.state === 'taken' && cell.role !== 'selected') {
      setShownTaken(cell.booking);
      return;
    }
    const open = new Set(cells.filter((c) => c.state === 'free').map((c) => c.hour));
    const result = nextRange(range, cell.hour, open);
    changeRange(result.blocked ? { from: cell.hour, to: cell.hour + 1 } : result.range);
  }

  function handleAmount(text: string) {
    setAmount(digitsAmount(text));
    setIsAmountEdited(true);
    setHasHoursChangedAfterEdit(false);
  }

  function handleApprove() {
    if (!range || amount === null || !canApprove || isSubmitting.current) return;
    isSubmitting.current = true;
    setNotice(null);
    const body = {
      date,
      hours: Array.from({ length: range.to - range.from }, (_, i) => range.from + i),
      amount,
    };
    approve.mutate(
      { id: inquiry.id, body },
      {
        onSuccess: onApproved,
        onError: (error) => {
          if (error instanceof ApiError && isServerNotice(error.code)) setNotice(error.code);
        },
        onSettled: () => {
          isSubmitting.current = false;
        },
      },
    );
  }

  const calendarDates = Array.from({ length: QUICK_WINDOW_DAYS }, (_, i) =>
    addDays(dateWindow.first, i),
  );
  const isAsDesired =
    range !== null &&
    date === inquiry.desiredDate &&
    range.from === inquiry.desiredStartHour &&
    range.to === inquiry.desiredEndHour;
  const heroDetail = [
    range && `${hours}시간`,
    range && amount !== null && formatWon(amount),
    cleanup && `정리 ${hourRangeLabel(cleanup.from, cleanup.to)}`,
  ]
    .filter(Boolean)
    .join(' · ');
  const depositPreview =
    range &&
    `승인하면 입금 기한 ${deadlineLabel(clock, depositDeadlinePreview(clock, date, range.from))}`;

  return (
    <div className="flex flex-1 flex-col">
      {/* 무엇을 승인하는지 맨 위에 크게 (시안 L7) */}
      <section aria-label="승인할 내용" className="px-5 pt-2 pb-4 lg:px-0">
        <p className="text-small text-ink-muted">{inquiry.roomName} · 승인할 내용</p>
        <p className="mt-2 text-page-title font-bold tabular-nums">
          <span className="block">{dateLabel(date)}</span>{' '}
          <span className="block">
            {range ? hourRangeLabel(range.from, range.to) : '시간을 골라 주세요'}
          </span>
        </p>
        {heroDetail && <p className="mt-1.5 text-sub text-ink-sub">{heroDetail}</p>}
      </section>

      {about}

      {notice && (
        <div
          ref={noticeRef}
          role="alert"
          tabIndex={-1}
          className="mx-5 mt-4 flex items-start gap-2 rounded-xl bg-status-held-bg px-3.5 py-3 text-sub font-semibold text-status-held-ink lg:mx-0"
        >
          <CircleAlert aria-hidden className="mt-0.5 size-5 shrink-0" />
          <p>{SERVER_NOTICE[notice]}</p>
        </div>
      )}

      <div className="border-t border-rule lg:-mx-4 lg:mt-4">
        <QuickFieldRow
          ref={dateRowRef}
          label="날짜"
          value={dateLabel(date)}
          isOpen={isCalendarOpen}
          controls={`${id}-date`}
          onToggle={() => setIsCalendarOpen((open) => !open)}
        />
        {isCalendarOpen && (
          <div id={`${id}-date`} className="border-b border-rule px-4 py-2">
            <DateCalendar
              selectable={calendarDates}
              selected={date}
              onSelect={(next) => {
                setDate(next);
                setIsCalendarOpen(false);
                setShownTaken(null);
                setNotice(null);
                dateRowRef.current?.focus();
              }}
            />
          </div>
        )}

        <QuickFieldRow
          label="시간"
          value={
            range ? (
              <>
                {hourRangeLabel(range.from, range.to)}{' '}
                <span className="font-normal text-ink-muted">
                  · {isAsDesired ? '희망과 같아요' : '희망과 달라요'}
                </span>
              </>
            ) : (
              '시간을 골라 주세요'
            )
          }
          isOpen={isTimeOpen}
          controls={`${id}-time`}
          onToggle={() => setIsTimeOpen((open) => !open)}
        />
        {(isTimeOpen || day.isError) && (
          <div id={`${id}-time`} className="flex flex-col gap-2.5 border-b border-rule px-4 py-3">
            {day.isError && !day.data ? (
              <div role="alert" className="flex items-center gap-3 text-sub text-ink-sub">
                시간표를 불러오지 못했어요.
                <Button variant="secondary" size="sm" onClick={() => void day.refetch()}>
                  다시 시도
                </Button>
              </div>
            ) : !day.data ? (
              <p className="py-6 text-center text-sub text-ink-muted">불러오는 중…</p>
            ) : (
              <ApprovalHourGrid
                cells={cells}
                isStale={day.isPlaceholderData}
                describedBy={`${id}-time-hint`}
                onTap={handleTap}
              />
            )}
            {block?.kind === 'overlap' && block.detail ? (
              <p className="flex items-start gap-2 text-sub font-semibold text-danger">
                <CircleAlert aria-hidden className="mt-0.5 size-5 shrink-0" />
                {block.detail}
              </p>
            ) : (
              range &&
              hours >= 2 &&
              day.data && (
                <p className="flex items-center gap-2 text-sub font-semibold text-status-open-ink">
                  <Check aria-hidden className="size-5" />이 시간은 비어 있어요 (정리 시간 포함)
                </p>
              )
            )}
            {shownTaken && (
              <output className="flex items-center gap-2 rounded-md bg-surface px-3 py-2.5 text-small">
                <Info aria-hidden className="size-4.5 shrink-0 text-status-busy-ink" />
                {takenLabel(shownTaken)}
              </output>
            )}
            <p id={`${id}-time-hint`} className="text-caption text-ink-muted">
              시작 칸, 끝 칸 순서로 눌러요. 2시간 이상, 끝난 뒤 1시간
              {cleanup && `(${hourRangeLabel(cleanup.from, cleanup.to)})`}은 정리 시간으로 함께
              잡혀요
            </p>
          </div>
        )}

        <label className="flex min-h-14 items-center gap-3 border-b border-field-border px-4 focus-within:shadow-[inset_0_-2px_0_var(--color-ink)]">
          <span className="w-16 shrink-0 text-sub text-ink-muted">
            금액 <span className="sr-only">(사장님이 정해요)</span>
          </span>
          <input
            inputMode="numeric"
            enterKeyHint="done"
            value={amount === null ? '' : formatWon(amount).replace('원', '')}
            onChange={(event) => handleAmount(event.target.value)}
            aria-describedby={`${id}-amount-hint`}
            className="h-14 min-w-0 flex-1 bg-transparent text-field font-bold text-ink tabular-nums outline-none"
          />
          <span aria-hidden className="text-body font-semibold">
            원
          </span>
        </label>
        <p
          id={`${id}-amount-hint`}
          className={cn(
            'px-4 pt-2 pb-3 text-small',
            hasHoursChangedAfterEdit ? 'font-semibold text-status-held-ink' : 'text-ink-muted',
          )}
        >
          {hasHoursChangedAfterEdit
            ? '시간이 바뀌었어요. 금액을 확인해 주세요'
            : isAmountEdited
              ? '고친 금액으로 승인해요.'
              : range
                ? `시간당 ${formatWon(hourlyRate)} × ${hours}시간으로 채웠어요. 고치면 그 금액으로 승인해요.`
                : '시간을 고르면 시간당 요금으로 채워요.'}
        </p>
      </div>

      <div className="sticky bottom-[calc(var(--spacing-admin-tab)+env(safe-area-inset-bottom))] mt-auto flex flex-col gap-2.5 border-t border-rule bg-card px-5 pt-3 pb-4 lg:static lg:border-0 lg:px-0 lg:pt-4">
        {/* 읽기 프로그램이 막힘 이유를 놓치지 않게 이 자리는 늘 두고 글자만 바꾼다 */}
        <p
          aria-live="polite"
          className={cn('text-small', block ? 'font-semibold text-danger' : 'text-ink-sub')}
        >
          {block ? block.summary : depositPreview}
        </p>
        {/* 폰은 거절이 왼쪽 (시안 L7), PC는 승인이 먼저 (시안 L11). 보이는 순서와 탭 순서가 폰에서 같게 DOM은 거절 먼저 */}
        <div className="flex items-center gap-2.5 lg:flex-row-reverse lg:justify-end">
          <Button
            variant="ghost"
            className="h-cta px-5 font-bold text-danger lg:h-control"
            onClick={onReject}
          >
            거절
          </Button>
          <Button
            className="h-cta flex-1 lg:h-control lg:flex-none lg:px-6"
            disabled={!canApprove}
            aria-busy={approve.isPending}
            onClick={handleApprove}
          >
            {approve.isPending && <LoaderCircle aria-hidden className="size-5 animate-spin" />}
            {block || amount === null ? '승인' : `승인 · ${formatWon(amount)}`}
          </Button>
        </div>
      </div>
    </div>
  );
}

function isServerNotice(code: string): code is ServerNotice {
  return (APPROVE_HANDLED as readonly string[]).includes(code);
}
