import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { Link, useNavigate, useSearch } from '@tanstack/react-router';
import { ChevronLeft, ChevronRight, Plus, X } from 'lucide-react';

import { toast } from 'sonner';

import type { AdminBooking } from '@shared/schemas/admin';
import { addDays, isValidKstDate, todayOf, type KstDate } from '@shared/time/kst';

import { roomQueries } from '../api/queries/room-queries';
import { Button, buttonVariants } from '../shared/ui/button';
import { adminQueries } from '../features/admin/api/admin-queries';
import { AddBookingFab } from '../features/admin/components/add-booking-fab';
import { AdminDayBoard } from '../features/admin/components/admin-day-board';
import { AdminWeekBoard } from '../features/admin/components/admin-week-board';
import { AdminWeekList } from '../features/admin/components/admin-week-list';
import { BoardViewToggle } from '../features/admin/components/board-view-toggle';
import { BoardSummary } from '../features/admin/components/board-summary';
import { BookingActions } from '../features/admin/components/booking-actions';
import { BookingDetail } from '../features/admin/components/booking-detail';
import { UrgentPendingCard } from '../features/admin/components/urgent-pending-card';
import { useQuickBookingStore } from '../features/admin/stores/quick-booking-store';
import {
  boardRows,
  freeRoomsNow,
  nowLinePercent,
  type BoardRoom,
} from '../features/admin/utils/board';
import { deadlineLeft, livePending } from '../features/admin/utils/pending';
import { isQuickDate, QUICK_WINDOW_DAYS } from '../features/admin/utils/quick';
import { useClock } from '../shared/hooks/use-clock';
import { useIsDesktop } from '../shared/hooks/use-is-desktop';
import { useNow } from '../shared/hooks/use-now';
import { dateLabel, monthDayLabel } from '../shared/lib/kst-format';

/** 예약 확인: 방 × 시간 예약판 (ADR 33). 고른 날짜와 열린 예약은 주소(`?date=&selected=`)에 남는다. */
export function AdminBookingsPage() {
  const isDesktop = useIsDesktop();
  const clock = useClock();
  // 지금 선과 남은 시간이 1분마다 움직이도록 다시 그린다
  useNow();
  const navigate = useNavigate({ from: '/admin/' });
  const search = useSearch({ from: '/admin/' });
  const today = todayOf(clock);
  const date = search.date && isValidKstDate(search.date) ? search.date : today;
  const selectedId = search.selected;
  const isWeek = search.view === 'week';
  /** 이전·다음 버튼이 옮기는 날 수 */
  const step = isWeek ? 7 : 1;
  /** 주 보기의 끝날 (보는 날부터 7일) */
  const weekEnd = addDays(date, 6);

  const day = useQuery({ ...adminQueries.byDate(date), enabled: !isWeek });
  const week = useQuery({
    ...adminQueries.byRange(date, weekEnd),
    enabled: isWeek,
    placeholderData: keepPreviousData,
  });
  const rooms = useQuery(roomQueries.list());
  const pending = useQuery(adminQueries.pending());
  const openQuick = useQuickBookingStore((s) => s.open);
  const quickDraft = useQuickBookingStore((s) => s.draft);
  const isQuickOpen = useQuickBookingStore((s) => s.isOpen);

  /** 지금 보기의 예약 조회 (에러·다시 시도용) */
  const board = isWeek ? week : day;
  const goTo = (next: KstDate) => void navigate({ search: { date: next, view: search.view } });
  const setView = (view: 'week' | undefined) => void navigate({ search: { date, view } });
  const openBooking = (id: string) => void navigate({ search: { date, selected: id } });
  /** 주 보기(PC 표, 폰 목록)가 함께 받는 것 */
  const weekProps = (weekRooms: readonly BoardRoom[], bookings: readonly AdminBooking[]) => ({
    rooms: weekRooms,
    start: date,
    today,
    bookings,
    isStale: week.isPlaceholderData,
    onOpenDay: (next: KstDate) => void navigate({ search: { date: next } }),
  });

  if (!isDesktop && selectedId) {
    return (
      <DetailPanel
        id={selectedId}
        leading={
          <Link
            to="/admin"
            search={{ date, view: search.view }}
            aria-label="예약판으로"
            className={buttonVariants({
              variant: 'ghost',
              size: 'icon',
              className: '-ml-3 text-ink',
            })}
          >
            <ChevronLeft aria-hidden className="size-6" />
          </Link>
        }
      />
    );
  }

  const rows =
    rooms.data && day.data ? boardRows(rooms.data.rooms, day.data.bookings, date, clock) : null;
  const isToday = date === today;
  const livePendings = livePending(pending.data?.bookings ?? [], clock.now());
  const urgent = livePendings[0];

  return (
    <>
      <main className="flex min-w-0 flex-1 flex-col gap-3 px-4 pt-4 pb-24 lg:px-6 lg:pt-5 lg:pb-6">
        {/* 폰: 1줄 "예약" + 하루/주, 2줄 날짜 이동 (시안 R1). PC: 한 줄 */}
        <div className="flex flex-wrap items-center gap-1.5 lg:gap-2.5">
          <h1 className="order-1 text-page-title font-bold lg:order-none lg:mr-2 lg:text-section">
            예약
          </h1>
          <span aria-hidden className="order-3 basis-full lg:hidden" />
          <Button
            variant="ghost"
            size="icon"
            aria-label={isWeek ? '이전 주' : '이전 날'}
            className="order-4 -ml-3 size-touch-min lg:order-none lg:ml-0 lg:size-8"
            onClick={() => goTo(addDays(date, -step))}
          >
            <ChevronLeft aria-hidden className="size-5" />
          </Button>
          <span
            aria-live="polite"
            className="order-5 min-w-[9.5em] flex-1 text-center text-body font-bold lg:order-none lg:flex-none lg:text-sub"
          >
            {isWeek ? `${monthDayLabel(date)} ~ ${monthDayLabel(weekEnd)}` : dateLabel(date)}
            {!isWeek && isToday && ' · 오늘'}
          </span>
          <Button
            variant="ghost"
            size="icon"
            aria-label={isWeek ? '다음 주' : '다음 날'}
            className="order-6 size-touch-min lg:order-none lg:size-8"
            onClick={() => goTo(addDays(date, step))}
          >
            <ChevronRight aria-hidden className="size-5" />
          </Button>
          {!isToday && (
            <Button
              variant="outline"
              size="sm"
              className="order-7 border-transparent lg:order-none lg:h-8 lg:border-control-border lg:px-2.5"
              onClick={() => goTo(today)}
            >
              오늘
            </Button>
          )}
          <div className="order-2 ml-auto lg:order-none lg:ml-0">
            <BoardViewToggle isWeek={isWeek} onChange={setView} />
          </div>
          {isDesktop && (
            <Button
              size="sm"
              className="ml-auto h-9"
              onClick={(event) => openQuick({ returnFocus: event.currentTarget })}
            >
              <Plus aria-hidden className="size-4.5" />
              예약 넣기
            </Button>
          )}
        </div>
        {!isDesktop && (
          <AddBookingFab onClick={(event) => openQuick({ returnFocus: event.currentTarget })} />
        )}
        {!isWeek && rows && (
          <BoardSummary
            dayWord={isToday ? '오늘' : monthDayLabel(date)}
            isToday={isToday}
            dayCount={rows.reduce((sum, row) => sum + row.bars.length, 0)}
            pendingCount={livePendings.length}
            urgentLeft={
              urgent?.depositDeadlineAt ? deadlineLeft(clock, urgent.depositDeadlineAt) : null
            }
            freeNow={isToday ? freeRoomsNow(rows, clock) : null}
          />
        )}
        {!isDesktop && urgent && (
          <UrgentPendingCard booking={urgent} clock={clock} boardDate={date} />
        )}
        {board.isError || rooms.isError ? (
          <LoadFailed
            onRetry={() => {
              void board.refetch();
              void rooms.refetch();
            }}
          />
        ) : isWeek ? (
          rooms.data && week.data ? (
            isDesktop ? (
              <AdminWeekBoard {...weekProps(rooms.data.rooms, week.data.bookings)} />
            ) : (
              <AdminWeekList {...weekProps(rooms.data.rooms, week.data.bookings)} />
            )
          ) : (
            <p className="py-10 text-center text-sub text-ink-muted">불러오는 중…</p>
          )
        ) : rows ? (
          <AdminDayBoard
            key={date}
            rows={rows}
            date={date}
            clock={clock}
            nowPercent={nowLinePercent(date, clock)}
            selectedId={selectedId}
            onOpenBooking={openBooking}
            draft={quickDraft?.date === date ? quickDraft : null}
            isDraftOpen={isQuickOpen}
            onPickRange={(roomId, span, cell) =>
              isQuickDate(date, clock)
                ? openQuick({ draft: { date, roomId, ...span }, returnFocus: cell })
                : toast(`예약 넣기는 오늘부터 ${QUICK_WINDOW_DAYS}일 안에서만 할 수 있어요`)
            }
            onInquiryCell={() => toast('아트홀은 문의를 승인해서 받아요')}
          />
        ) : (
          <p className="py-10 text-center text-sub text-ink-muted">불러오는 중…</p>
        )}
      </main>
      {isDesktop && selectedId && (
        <aside className="sticky top-0 flex h-dvh w-90 shrink-0 flex-col overflow-y-auto border-l border-rule">
          <DetailPanel
            id={selectedId}
            leading={null}
            trailing={
              <Link
                to="/admin"
                search={{ date, view: search.view }}
                aria-label="상세 닫기"
                className={buttonVariants({
                  variant: 'ghost',
                  size: 'icon',
                  className: 'text-ink',
                })}
              >
                <X aria-hidden className="size-5" />
              </Link>
            }
          />
        </aside>
      )}
    </>
  );
}

function DetailPanel({
  id,
  leading,
  trailing,
}: {
  id: string;
  leading: React.ReactNode;
  trailing?: React.ReactNode;
}) {
  const clock = useClock();
  const detail = useQuery(adminQueries.detail(id));
  if (detail.isPending) {
    return <p className="px-5 py-10 text-center text-sub text-ink-muted">불러오는 중…</p>;
  }
  if (detail.isError) return <LoadFailed onRetry={() => void detail.refetch()} />;
  return (
    <>
      {trailing && <div className="flex justify-end px-3 pt-3">{trailing}</div>}
      <BookingDetail
        booking={detail.data}
        clock={clock}
        leading={leading}
        actions={isActionable(detail.data) ? <BookingActions booking={detail.data} /> : undefined}
      />
    </>
  );
}

/** 입금 대기·확정만 손댈 수 있다 (취소·기한 지남은 버튼 없음) */
function isActionable(booking: AdminBooking) {
  return booking.status === 'pending_payment' || booking.status === 'confirmed';
}

function LoadFailed({ onRetry }: { onRetry: () => void }) {
  return (
    <div role="alert" className="flex flex-col items-center gap-3 px-5 py-10 text-center">
      <p className="text-sub text-ink-sub">예약을 불러오지 못했어요.</p>
      <Button variant="secondary" onClick={onRetry}>
        다시 시도
      </Button>
    </div>
  );
}
