import {
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
} from 'react';

import { Tooltip } from '@base-ui/react/tooltip';

import type { AdminBooking } from '@shared/schemas/admin';
import type { Clock, KstDate } from '@shared/time/kst';

import type { HourRange } from '@client/lib/hour-range';
import { cn } from '@client/lib/cn';
import { dateLabel, hourLabel } from '@client/lib/kst-format';
import { formatWon } from '@client/lib/money';

import { useBoardSelection } from '../hooks/use-board-selection';
import {
  BOARD_HOURS,
  bookingText,
  moveBoardFocus,
  rangeClashes,
  type BoardCell,
  type BoardPosition,
  type BoardRow,
} from '../utils/board';
import { ADMIN_STATUS_LABEL } from '../utils/format';
import { hourRangeLabel } from '../utils/quick';
import { BoardBookingBar } from './board-booking-bar';

export type AdminDayBoardProps = {
  rows: readonly BoardRow[];
  date: KstDate;
  clock: Clock;
  /** 지금 선 위치 (0~1). 오늘이 아니면 null */
  nowPercent: number | null;
  /** 열려 있는 예약 (막대에 테두리) */
  selectedId: string | undefined;
  onOpenBooking: (bookingId: string) => void;
  /** 빠른 입력 창에서 고르고 있는 범위 (이 날짜일 때만). 창이 열려 있으면 검은 막대로 보인다 */
  draft: (HourRange & { roomId: string }) | null;
  isDraftOpen: boolean;
  /** 빈 칸을 고르면: 방, 범위, 닫은 뒤 초점을 돌려줄 칸 */
  onPickRange: (roomId: string, span: HourRange, cell: HTMLElement) => void;
  /** 아트홀 빈 칸을 눌렀을 때 */
  onInquiryCell: () => void;
};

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
  draft,
  isDraftOpen,
  onPickRange,
  onInquiryCell,
}: AdminDayBoardProps) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const firstFocus: BoardPosition = {
    row: 0,
    col: nowPercent === null ? 0 : Math.min(Math.floor(nowPercent * BOARD_HOURS), BOARD_HOURS - 1),
  };
  const [focus, setFocus] = useState<BoardPosition>(firstFocus);
  // 같은 날짜에서 방이 줄어도 Tab으로 들어갈 칸이 남게
  const tabStop = { ...focus, row: Math.min(focus.row, Math.max(rows.length - 1, 0)) };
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
    // 창 크기뿐 아니라 PC 상세가 열려 판이 좁아질 때도 다시 잰다
    if (!scroller || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(updateMoreRight);
    observer.observe(scroller);
    return () => observer.disconnect();
  }, []);

  function cellAt(position: BoardPosition) {
    return scrollRef.current?.querySelector<HTMLElement>(
      `[data-pos="${position.row}-${position.col}"]`,
    );
  }

  const draftRow = draft ? rows.findIndex((r) => r.room.id === draft.roomId) : -1;
  const selection = useBoardSelection({
    lastPick: draft && draftRow >= 0 ? { row: draftRow, from: draft.from, to: draft.to } : null,
    onPick: pick,
  });

  function pick(rowIndex: number, span: HourRange) {
    const row = rows[rowIndex];
    const col = row?.cells.findIndex((c) => c.hour === span.from) ?? -1;
    const first = cellAt({ row: rowIndex, col });
    if (!row || !first) return;
    setFocus({ row: rowIndex, col });
    onPickRange(row.room.id, span, first);
  }

  function activate(row: BoardRow, cell: BoardCell) {
    const booking = bookingOf(cell);
    if (booking) onOpenBooking(booking.id);
    else if (cell.state === 'inquiry') onInquiryCell();
  }

  function handleClick(event: { shiftKey: boolean }, rowIndex: number, cell: BoardCell) {
    if (selection.handleClick(event, rowIndex, cell)) return;
    const row = rows[rowIndex];
    if (row) activate(row, cell);
  }

  function handleKeyDown(event: KeyboardEvent, rowIndex: number, cell: BoardCell) {
    const next = moveBoardFocus(focus, event.key, { rows: rows.length, hours: BOARD_HOURS });
    const nextHour = next ? (rows[next.row]?.cells[next.col]?.hour ?? null) : null;
    if (selection.handleKeyDown(event, rowIndex, cell, nextHour)) {
      event.preventDefault();
      return;
    }
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      const row = rows[rowIndex];
      if (row) activate(row, cell);
      return;
    }
    if (!next) return;
    event.preventDefault();
    setFocus(next);
    cellAt(next)?.focus();
  }

  // 검은 막대: 끄는 중이면 끄는 범위, 아니면 창에서 고르고 있는 범위
  const ghost =
    selection.pickingSpan ??
    (isDraftOpen && draft && draftRow >= 0 ? { row: draftRow, ...draft } : null);

  return (
    <div
      style={{ ['--hours' as string]: BOARD_HOURS }}
      className={cn(
        'relative [--hour:60px] [--rooms:96px] lg:[--hour:76px] lg:[--rooms:148px]',
        // 끄는 동안 글자가 선택되지 않게
        selection.pickingSpan && 'select-none',
      )}
    >
      <div
        ref={scrollRef}
        onScroll={updateMoreRight}
        className="relative [scroll-padding-inline-start:var(--rooms)] overflow-x-auto overscroll-x-contain rounded-xl border border-rule"
      >
        <div className="relative min-w-[calc(var(--rooms)+var(--hours)*var(--hour))]">
          {/* 막대 툴팁을 한 번 띄운 뒤에는 옆 막대로 옮겨도 바로 뜬다 */}
          <Tooltip.Provider>
            {/* oxlint-disable-next-line jsx-a11y/no-noninteractive-element-to-interactive-role -- 표를 화살표로 칸을 옮기는 grid로 쓴다 (WAI-ARIA APG Data Grid 패턴, ADR 33) */}
            <table role="grid" aria-label={`방별 시간표, ${dateLabel(date)}`} className="block">
              <thead className="block">
                <tr
                  // oxlint-disable-next-line jsx-a11y/no-redundant-roles, jsx-a11y/no-interactive-element-to-noninteractive-role -- 표 부분을 block·grid로 배치해 Safari가 표 역할을 잃으므로 줄 역할을 명시한다 (gridcell과 같은 이유)
                  role="row"
                  className={ROW_GRID}
                >
                  <th
                    // oxlint-disable-next-line jsx-a11y/no-redundant-roles -- 표 부분을 block·grid로 배치해 Safari가 표 역할을 잃으므로 명시한다 (gridcell과 같은 이유)
                    role="columnheader"
                    scope="col"
                    className="sticky left-0 z-3 border-b border-rule bg-card px-3.5 py-2 text-left text-caption font-normal text-ink-muted"
                  >
                    방
                  </th>
                  {rows[0]?.cells.map((cell) => (
                    <th
                      key={cell.hour}
                      // oxlint-disable-next-line jsx-a11y/no-redundant-roles -- 표 부분을 block·grid로 배치해 Safari가 표 역할을 잃으므로 명시한다 (gridcell과 같은 이유)
                      role="columnheader"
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
                  <tr
                    key={row.room.id}
                    // oxlint-disable-next-line jsx-a11y/no-redundant-roles, jsx-a11y/no-interactive-element-to-noninteractive-role -- 표 부분을 block·grid로 배치해 Safari가 표 역할을 잃으므로 줄 역할을 명시한다 (gridcell과 같은 이유)
                    role="row"
                    className={ROW_GRID}
                  >
                    <th
                      // oxlint-disable-next-line jsx-a11y/no-redundant-roles -- 표 부분을 block·grid로 배치해 Safari가 표 역할을 잃으므로 명시한다 (gridcell과 같은 이유)
                      role="rowheader"
                      scope="row"
                      className="sticky left-0 z-3 flex h-15 flex-col justify-center border-r border-b border-rule bg-card px-2.5 text-left lg:h-16 lg:px-3.5"
                    >
                      <span className="truncate text-sub font-bold">{row.room.name}</span>
                      {row.room.bookingMode === 'inquiry' ? (
                        <span className="truncate text-caption font-normal text-ink-muted">
                          문의로 받음
                        </span>
                      ) : (
                        <span className="hidden truncate text-caption font-normal text-ink-muted lg:block">
                          시간당 {formatWon(row.room.hourlyRate)}
                        </span>
                      )}
                    </th>
                    {row.cells.map((cell, col) => {
                      const bar = row.bars.find((b) => b.startHour === cell.hour);
                      const isGhostStart = ghost?.row === rowIndex && ghost.from === cell.hour;
                      return (
                        <BoardCellView
                          key={cell.hour}
                          roomName={row.room.name}
                          cell={cell}
                          clock={clock}
                          isSelected={
                            bookingOf(cell)?.id === selectedId && selectedId !== undefined
                          }
                          pos={`${rowIndex}-${col}`}
                          isTabStop={tabStop.row === rowIndex && tabStop.col === col}
                          onFocus={() =>
                            setFocus((prev) =>
                              prev.row === rowIndex && prev.col === col
                                ? prev
                                : { row: rowIndex, col },
                            )
                          }
                          onClick={(event) => handleClick(event, rowIndex, cell)}
                          onKeyDown={(event) => handleKeyDown(event, rowIndex, cell)}
                          onPointerDown={(event) =>
                            selection.handlePointerDown(event, rowIndex, cell)
                          }
                          onPointerEnter={(event) =>
                            selection.handlePointerEnter(event, rowIndex, cell)
                          }
                        >
                          {bar && (
                            <BoardBookingBar
                              roomName={row.room.name}
                              booking={bar.booking}
                              hours={bar.hours}
                              clock={clock}
                              isSelected={bar.booking.id === selectedId}
                              onOpen={() => onOpenBooking(bar.booking.id)}
                            />
                          )}
                          {isGhostStart && ghost && (
                            <GhostBar
                              span={ghost}
                              isClash={rangeClashes(row, { roomId: row.room.id, ...ghost })}
                            />
                          )}
                        </BoardCellView>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </Tooltip.Provider>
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

const ROW_GRID = 'grid grid-cols-[var(--rooms)_repeat(var(--hours),minmax(var(--hour),1fr))]';

const SPOKEN: Record<BoardCell['state'], string> = {
  free: '비어 있음',
  past: '지난 시간',
  taken: '',
  cleanup: '정리 시간',
  inquiry: '문의로 받는 방',
};

function spokenOf(cell: BoardCell, clock: Clock): string {
  const booking = cell.state === 'taken' || cell.state === 'past' ? cell.booking : undefined;
  if (!booking) return SPOKEN[cell.state];
  const { name, range, left } = bookingText(booking, clock);
  return [
    cell.state === 'past' && SPOKEN.past,
    `${ADMIN_STATUS_LABEL[booking.status]} ${name}`,
    range,
    left?.label,
  ]
    .filter(Boolean)
    .join(', ');
}

/** 칸이 가리키는 예약 (찬 칸, 정리 칸, 예약이 있던 끝난 칸) */
function bookingOf(cell: BoardCell): AdminBooking | undefined {
  return 'booking' in cell ? cell.booking : undefined;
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
  onPointerDown,
  onPointerEnter,
  children,
}: {
  roomName: string;
  cell: BoardCell;
  clock: Clock;
  isSelected: boolean;
  pos: string;
  isTabStop: boolean;
  onFocus: () => void;
  onClick: (event: { shiftKey: boolean }) => void;
  onKeyDown: (event: KeyboardEvent) => void;
  onPointerDown: (event: PointerEvent) => void;
  onPointerEnter: (event: PointerEvent) => void;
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
      onPointerDown={onPointerDown}
      onPointerEnter={onPointerEnter}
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

/** 빠른 입력으로 고르고 있는 범위. 겹치면 빨갛게 (저장은 입력 창이 막는다) */
function GhostBar({ span, isClash }: { span: HourRange; isClash: boolean }) {
  return (
    <div
      id="quick-ghost"
      aria-hidden
      style={{ width: `calc(${(span.to - span.from) * 100}% - 6px)` }}
      className={cn(
        'pointer-events-none absolute inset-y-1.5 left-0.75 z-2 flex items-center rounded-md px-2 text-small font-bold whitespace-nowrap text-on-ink shadow-pop',
        isClash ? 'bg-danger' : 'bg-ink',
      )}
    >
      {hourRangeLabel(span.from, span.to)}
    </div>
  );
}
