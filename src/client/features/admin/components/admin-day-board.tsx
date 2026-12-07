import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';

import type { AdminBooking } from '@shared/schemas/admin';
import type { Clock, KstDate } from '@shared/time/kst';

import { cn } from '@client/lib/cn';
import { dateLabel, hourLabel, remainingLabel } from '@client/lib/kst-format';
import { formatWon } from '@client/lib/money';

import { moveBoardFocus, type BoardCell, type BoardPosition, type BoardRow } from '../utils/board';
import { ADMIN_STATUS_LABEL, SOURCE_LABEL } from '../utils/format';
import { hourRangeLabel } from '../utils/quick';

export type AdminDayBoardProps = {
  rows: readonly BoardRow[];
  date: KstDate;
  clock: Clock;
  /** 지금 선 위치 (0~1). 오늘이 아니면 null */
  nowPercent: number | null;
  /** 열려 있는 예약 (막대에 테두리) */
  selectedId: string | undefined;
  onOpenBooking: (bookingId: string) => void;
  onPickFree: (roomId: string, hour: number) => void;
  /** 아트홀 빈 칸을 눌렀을 때 */
  onInquiryCell: () => void;
};

const HOURS = 12;

/**
 * 사장님 예약판: 방이 줄, 10~21시가 칸 (ADR 33).
 * 칸 하나만 Tab으로 들어가고 화살표로 옮긴다 (roving tabindex). 막대는 마우스용이고,
 * 키보드는 찬 칸에서 Enter로 같은 예약을 연다.
 */
export function AdminDayBoard({
  rows,
  date,
  clock,
  nowPercent,
  selectedId,
  onOpenBooking,
  onPickFree,
  onInquiryCell,
}: AdminDayBoardProps) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const firstFocus: BoardPosition = {
    row: 0,
    col: nowPercent === null ? 0 : Math.min(Math.floor(nowPercent * HOURS), HOURS - 1),
  };
  const [focus, setFocus] = useState<BoardPosition>(firstFocus);
  const firstCol = useRef(firstFocus.col);
  const [hasMoreRight, setHasMoreRight] = useState(false);

  function updateMoreRight() {
    const scroller = scrollRef.current;
    if (!scroller) return;
    setHasMoreRight(scroller.scrollLeft + scroller.clientWidth < scroller.scrollWidth - 2);
  }

  // 처음 그릴 때 지금 시각(없으면 10시) 칸이 보이게 판을 밀어 둔다 (폰).
  // 날짜가 바뀌면 페이지가 key로 판을 새로 그린다.
  useEffect(() => {
    const scroller = scrollRef.current;
    const cell = scroller?.querySelector<HTMLElement>(`[data-pos="0-${firstCol.current}"]`);
    if (scroller && cell) scroller.scrollLeft = Math.max(0, cell.offsetLeft - cell.offsetWidth * 3);
    updateMoreRight();
    window.addEventListener('resize', updateMoreRight);
    return () => window.removeEventListener('resize', updateMoreRight);
  }, []);

  function cellAt(position: BoardPosition) {
    return scrollRef.current?.querySelector<HTMLElement>(
      `[data-pos="${position.row}-${position.col}"]`,
    );
  }

  function activate(row: BoardRow, cell: BoardCell) {
    if (cell.state === 'taken' || cell.state === 'cleanup') onOpenBooking(cell.booking.id);
    else if (cell.state === 'free') onPickFree(row.room.id, cell.hour);
    else if (cell.state === 'inquiry') onInquiryCell();
  }

  function handleKeyDown(event: KeyboardEvent, row: BoardRow, cell: BoardCell) {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      activate(row, cell);
      return;
    }
    const next = moveBoardFocus(focus, event.key, { rows: rows.length, hours: HOURS });
    if (!next) return;
    event.preventDefault();
    setFocus(next);
    cellAt(next)?.focus();
  }

  return (
    <div className="relative [--hour:60px] [--rooms:96px] lg:[--hour:76px] lg:[--rooms:148px]">
      <div
        ref={scrollRef}
        onScroll={updateMoreRight}
        className="relative [scroll-padding-inline-start:var(--rooms)] overflow-x-auto overscroll-x-contain rounded-xl border border-rule"
      >
        <div className="relative min-w-[calc(var(--rooms)+12*var(--hour))]">
          {/* oxlint-disable-next-line jsx-a11y/no-noninteractive-element-to-interactive-role -- 표를 화살표로 칸을 옮기는 grid로 쓴다 (WAI-ARIA APG Data Grid 패턴, ADR 33) */}
          <table role="grid" aria-label={`방별 시간표, ${dateLabel(date)}`} className="block">
            <thead className="block">
              <tr className={ROW_GRID}>
                <th
                  scope="col"
                  className="sticky left-0 z-3 border-b border-rule bg-card px-3.5 py-2 text-left text-caption font-normal text-ink-muted"
                >
                  방
                </th>
                {rows[0]?.cells.map((cell) => (
                  <th
                    key={cell.hour}
                    scope="col"
                    className="border-b border-rule py-2 pl-1.5 text-left text-caption font-normal text-ink-muted tabular-nums"
                  >
                    {hourLabel(cell.hour)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="relative block">
              {rows.map((row, rowIndex) => (
                <tr key={row.room.id} className={ROW_GRID}>
                  <th
                    scope="row"
                    className="sticky left-0 z-3 flex h-15 flex-col justify-center border-r border-b border-rule bg-card px-2.5 text-left lg:h-16 lg:px-3.5"
                  >
                    <span className="truncate text-sub font-bold">{row.room.name}</span>
                    {row.room.bookingMode === 'inquiry' ? (
                      <span className="truncate text-caption font-normal text-ink-muted">
                        문의로 받음
                        <span className="hidden lg:inline">
                          {' '}
                          · 시간당 {formatWon(row.room.hourlyRate)}
                        </span>
                      </span>
                    ) : (
                      <span className="hidden truncate text-caption font-normal text-ink-muted lg:block">
                        시간당 {formatWon(row.room.hourlyRate)}
                      </span>
                    )}
                  </th>
                  {row.cells.map((cell, col) => {
                    const bar = row.bars.find((b) => b.startHour === cell.hour);
                    return (
                      <BoardCellView
                        key={cell.hour}
                        roomName={row.room.name}
                        cell={cell}
                        clock={clock}
                        isSelected={
                          (cell.state === 'taken' || cell.state === 'cleanup') &&
                          cell.booking.id === selectedId
                        }
                        pos={`${rowIndex}-${col}`}
                        isTabStop={focus.row === rowIndex && focus.col === col}
                        onFocus={() => setFocus({ row: rowIndex, col })}
                        onClick={() => activate(row, cell)}
                        onKeyDown={(event) => handleKeyDown(event, row, cell)}
                      >
                        {bar && (
                          <BookingBar
                            roomName={row.room.name}
                            booking={bar.booking}
                            hours={bar.hours}
                            clock={clock}
                            isSelected={bar.booking.id === selectedId}
                            onOpen={() => onOpenBooking(bar.booking.id)}
                          />
                        )}
                      </BoardCellView>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
          {nowPercent !== null && (
            <div
              aria-hidden
              style={{ left: `calc(var(--rooms) + (100% - var(--rooms)) * ${nowPercent})` }}
              className="pointer-events-none absolute top-8 bottom-0 z-1 w-0.5 bg-danger"
            />
          )}
        </div>
      </div>
      {hasMoreRight && (
        // 옆으로 더 있다는 표시 (PC 좁은 폭, 상세가 열렸을 때, 폰)
        <div
          aria-hidden
          className="pointer-events-none absolute inset-y-px right-px w-8 rounded-r-xl bg-linear-to-l from-paper to-transparent"
        />
      )}
    </div>
  );
}

const ROW_GRID = 'grid grid-cols-[var(--rooms)_repeat(12,minmax(var(--hour),1fr))]';

const SPOKEN: Record<BoardCell['state'], string> = {
  free: '비어 있음',
  past: '지난 시간',
  taken: '',
  cleanup: '정리 시간',
  inquiry: '문의로 받는 방',
};

function spokenOf(cell: BoardCell, clock: Clock): string {
  if (cell.state !== 'taken') return SPOKEN[cell.state];
  const { booking } = cell;
  const left =
    booking.status === 'pending_payment' && booking.depositDeadlineAt !== null
      ? remainingLabel(clock, booking.depositDeadlineAt)
      : null;
  return [
    `${ADMIN_STATUS_LABEL[booking.status]} ${booking.customerName ?? '이름 없음'}`,
    hourRangeLabel(booking.startHour, booking.endHour),
    left,
  ]
    .filter(Boolean)
    .join(', ');
}

const HATCH =
  'bg-[repeating-linear-gradient(135deg,var(--color-surface)_0_6px,var(--color-paper)_6px_12px)]';

function BoardCellView({
  roomName,
  cell,
  clock,
  isSelected,
  pos,
  isTabStop,
  onFocus,
  onClick,
  onKeyDown,
  children,
}: {
  roomName: string;
  cell: BoardCell;
  clock: Clock;
  isSelected: boolean;
  pos: string;
  isTabStop: boolean;
  onFocus: () => void;
  onClick: () => void;
  onKeyDown: (event: KeyboardEvent) => void;
  children?: ReactNode;
}) {
  const isFree = cell.state === 'free';
  return (
    <td
      // oxlint-disable-next-line jsx-a11y/no-redundant-roles -- grid 표 안 td의 gridcell 역할을 모든 보조기기·테스트 도구(aria-query)가 추론하지는 않아 명시한다
      role="gridcell"
      data-pos={pos}
      tabIndex={isTabStop ? 0 : -1}
      aria-selected={isSelected || undefined}
      aria-label={`${roomName} ${hourLabel(cell.hour)} ${spokenOf(cell, clock)}`}
      onFocus={onFocus}
      onClick={onClick}
      onKeyDown={onKeyDown}
      className={cn(
        'group relative block h-15 border-b border-l border-rule p-0 outline-none lg:h-16',
        // 키보드 칸 테두리를 막대 위로 올린다 (막대가 걸친 칸에서도 보이게)
        'focus-visible:z-3 focus-visible:outline-2 focus-visible:-outline-offset-3 focus-visible:outline-ink',
        isFree ? 'cursor-cell' : cell.state === 'inquiry' ? 'cursor-not-allowed' : 'cursor-default',
        cell.state === 'past' && HATCH,
        cell.state === 'inquiry' && 'bg-surface/50',
      )}
    >
      {isFree && (
        <span
          aria-hidden
          className="absolute inset-x-1 inset-y-1.5 hidden place-items-center rounded-md border-[1.5px] border-dashed border-control-border text-caption font-semibold text-ink-sub group-hover:grid group-focus-visible:grid"
        >
          + {hourLabel(cell.hour)}
        </span>
      )}
      {cell.state === 'cleanup' && (
        <span
          aria-hidden
          className={cn(
            'absolute inset-x-0.75 inset-y-1.5 grid place-items-center rounded-r-md border border-dashed border-control-border text-caption text-ink-muted',
            HATCH,
          )}
        >
          정리
        </span>
      )}
      {children}
    </td>
  );
}

function BookingBar({
  roomName,
  booking,
  hours,
  clock,
  isSelected,
  onOpen,
}: {
  roomName: string;
  booking: AdminBooking;
  hours: number;
  clock: Clock;
  isSelected: boolean;
  onOpen: () => void;
}) {
  const isPending = booking.status === 'pending_payment';
  const range = hourRangeLabel(booking.startHour, booking.endHour);
  const name = booking.customerName ?? '이름 없음';
  const left =
    isPending && booking.depositDeadlineAt !== null
      ? remainingLabel(clock, booking.depositDeadlineAt)
      : null;
  const isShort = hours === 1;
  const sub = isPending
    ? `입금 대기${left ? ` · ${left}` : ''}`
    : isShort
      ? SOURCE_LABEL[booking.source]
      : `${range} · ${SOURCE_LABEL[booking.source]}`;

  return (
    <button
      type="button"
      tabIndex={-1}
      aria-label={`${roomName} ${range} ${name} ${ADMIN_STATUS_LABEL[booking.status]}`}
      aria-pressed={isSelected}
      onClick={(event) => {
        // 칸의 누르기(빈 칸 → 빠른 입력)로 번지지 않게
        event.stopPropagation();
        onOpen();
      }}
      style={{ width: `calc(${hours * 100}% - 6px)` }}
      className={cn(
        'absolute inset-y-1.5 left-0.75 z-2 flex flex-col justify-center overflow-hidden rounded-md border px-2 text-left leading-tight lg:px-2.5',
        'hover:border-ink group-focus-visible:outline-2 group-focus-visible:outline-offset-1 group-focus-visible:outline-ink',
        isPending
          ? 'border-status-held-edge bg-status-held-bg'
          : 'border-control-border bg-status-busy-bg',
        isSelected && 'outline-2 outline-offset-1 outline-ink',
      )}
    >
      <span className="truncate text-small font-bold text-ink">{name}</span>
      <span
        className={cn(
          'truncate text-caption',
          isPending ? 'font-semibold text-status-held-ink' : 'text-status-busy-ink',
        )}
      >
        {sub}
      </span>
    </button>
  );
}
