import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { CalendarDays, Check, CircleAlert, Info, LoaderCircle } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

import type { AdminBooking, AdminInquiry, ApprovedInquiry } from '@shared/schemas/admin';
import { addDays, type KstDate } from '@shared/time/kst';

import { ApiError } from '@client/api/api-client';
import { DateCalendar } from '@client/shared/components/date-calendar';
import { Button } from '@client/shared/ui/button';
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

export type InquiryApproveFormProps = {
  inquiry: AdminInquiry;
  /** 방 요금 (금액을 미리 채울 때만 쓴다. 승인 금액은 사장님이 정한다) */
  hourlyRate: number;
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
 * 아트홀 승인 폼 (시안 4-6·4-12·4-15). 날짜·시간은 희망값, 금액은 방 요금 × 시간으로 채워 둔다.
 * 금액은 고치기 전까지 시간을 따라 바뀐다. 승인할 수 있는지는 서버가 다시 판정한다 (절대 규칙 3).
 */
export function InquiryApproveForm({
  inquiry,
  hourlyRate,
  onApproved,
  onReject,
}: InquiryApproveFormProps) {
  const clock = useClock();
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
  const summaryDetail = block
    ? null
    : [
        cleanup && `정리 ${hourRangeLabel(cleanup.from, cleanup.to)}`,
        amount !== null && formatWon(amount),
        range &&
          `승인하면 입금 기한 ${deadlineLabel(clock, depositDeadlinePreview(clock, date, range.from))}`,
      ]
        .filter(Boolean)
        .join(' · ');

  return (
    <section aria-labelledby="approve-title" className="flex flex-1 flex-col">
      <div className="flex flex-col gap-3.5 px-5 pt-5 pb-4 lg:px-0 lg:pt-0">
        <h3 id="approve-title" className="text-section font-bold">
          이렇게 승인할게요
        </h3>

        {notice && (
          <div
            ref={noticeRef}
            role="alert"
            tabIndex={-1}
            className="flex items-start gap-2 rounded-xl bg-status-held-bg px-3.5 py-3 text-sub font-semibold text-status-held-ink"
          >
            <CircleAlert aria-hidden className="mt-0.5 size-5 shrink-0" />
            <p>{SERVER_NOTICE[notice]}</p>
          </div>
        )}

        <div>
          <div className="mb-1.5 text-caption text-ink-muted">날짜</div>
          <Button
            variant="outline"
            aria-expanded={isCalendarOpen}
            onClick={() => setIsCalendarOpen((open) => !open)}
          >
            <CalendarDays aria-hidden className="size-5" />
            <span className="text-body font-bold">{dateLabel(date)}</span>
            <span className="text-small text-ink-sub">바꾸기</span>
          </Button>
        </div>
        {isCalendarOpen && (
          <DateCalendar
            selectable={calendarDates}
            selected={date}
            onSelect={(next) => {
              setDate(next);
              setIsCalendarOpen(false);
              setShownTaken(null);
              setNotice(null);
            }}
          />
        )}

        <div className="flex flex-col gap-2.5">
          <div className="text-caption text-ink-muted">
            시간 · 시작 칸, 마지막 칸 (2시간 이상, 끝나고 1시간 정리)
          </div>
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
            <ApprovalHourGrid cells={cells} isStale={day.isPlaceholderData} onTap={handleTap} />
          )}
          {block?.kind === 'overlap' && block.detail ? (
            <p className="flex items-start gap-2 rounded-xl bg-status-held-bg px-3.5 py-3 text-sub font-semibold text-status-held-ink">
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
        </div>

        <label className="block">
          <span className="text-caption text-ink-muted">금액 (사장님이 정해요)</span>
          <span className="flex items-baseline border-b border-field-border focus-within:border-b-2 focus-within:border-ink">
            <input
              inputMode="numeric"
              value={amount === null ? '' : formatWon(amount).replace('원', '')}
              onChange={(event) => handleAmount(event.target.value)}
              className="h-14 min-w-0 flex-1 bg-transparent text-figure font-bold text-ink outline-none"
            />
            <span aria-hidden className="text-body font-semibold">
              원
            </span>
          </span>
        </label>
        <p
          className={
            hasHoursChangedAfterEdit
              ? 'text-small font-semibold text-status-held-ink'
              : 'text-small text-ink-muted'
          }
        >
          {hasHoursChangedAfterEdit
            ? '시간이 바뀌었어요. 금액을 확인해 주세요'
            : isAmountEdited
              ? '고친 금액으로 승인해요.'
              : `시간당 ${formatWon(hourlyRate)} × ${hours}시간으로 채웠어요. 고치면 그 금액으로 승인해요.`}
        </p>
      </div>

      <div className="sticky bottom-[calc(var(--spacing-admin-tab)+env(safe-area-inset-bottom))] mt-auto flex flex-col gap-3 border-t border-rule bg-card px-5 pt-3 pb-4 lg:static lg:border-0 lg:px-0 lg:pt-2">
        <div className="text-small text-ink-sub">
          <b aria-live="polite" className="block text-body text-ink">
            {inquiry.roomName} · {dateLabel(date)}{' '}
            {range
              ? `${hourRangeLabel(range.from, range.to)} · ${hours}시간`
              : '· 시간을 골라 주세요'}
          </b>
          {/* 읽기 프로그램이 막힘 이유를 놓치지 않게 이 자리는 늘 두고 글자만 바꾼다 */}
          <p aria-live="polite" className={block ? 'font-semibold text-danger' : undefined}>
            {block ? block.summary : summaryDetail}
          </p>
        </div>
        <div className="flex gap-2.5 lg:justify-end">
          <Button
            variant="destructive"
            className="h-cta flex-1 lg:h-control lg:flex-none"
            onClick={onReject}
          >
            거절
          </Button>
          <Button
            className="h-cta flex-[1.8] lg:h-control lg:flex-none"
            disabled={!canApprove}
            aria-busy={approve.isPending}
            onClick={handleApprove}
          >
            {approve.isPending && <LoaderCircle aria-hidden className="size-5 animate-spin" />}
            {block || amount === null ? '승인' : `승인 · ${formatWon(amount)}`}
          </Button>
        </div>
      </div>
    </section>
  );
}

function isServerNotice(code: string): code is ServerNotice {
  return (APPROVE_HANDLED as readonly string[]).includes(code);
}
