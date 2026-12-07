import { useQuery } from '@tanstack/react-query';
import { Link, useNavigate, useSearch } from '@tanstack/react-router';
import { ChevronLeft, ChevronRight, CirclePlus, X } from 'lucide-react';

import type { AdminBooking } from '@shared/schemas/admin';
import { addDays, isValidKstDate, todayOf, type KstDate } from '@shared/time/kst';

import { roomQueries } from '../api/queries/room-queries';
import { WeekStrip } from '../components/common/week-strip';
import { Button, buttonVariants } from '../components/ui/button';
import { adminQueries } from '../features/admin/api/admin-queries';
import { AdminDayList } from '../features/admin/components/admin-day-list';
import { AdminWeekTable } from '../features/admin/components/admin-week-table';
import { BookingActions } from '../features/admin/components/booking-actions';
import { BookingDetail } from '../features/admin/components/booking-detail';
import { useQuickBookingStore } from '../features/admin/stores/quick-booking-store';
import { bookingsByCell, weekDates, weekStartOf } from '../features/admin/utils/week';
import { useClock } from '../hooks/use-clock';
import { useIsDesktop } from '../hooks/use-is-desktop';
import { useNow } from '../hooks/use-now';
import { dateLabel, monthDayLabel } from '../lib/kst-format';

/** 폰 주 띠에서 앞뒤로 넘겨 볼 수 있는 주 수 */
const STRIP_WEEKS_BEFORE = 1;
const STRIP_WEEKS_AFTER = 2;

/** 예약 확인 (시안 4-1·4-2·4-7). 고른 날짜와 열린 예약은 주소(`?date=&selected=`)에 남는다. */
export function AdminBookingsPage() {
  const isDesktop = useIsDesktop();
  const clock = useClock();
  // 남은 시간 표시가 1분마다 줄도록 다시 그린다
  useNow();
  const search = useSearch({ from: '/admin/' });
  const today = todayOf(clock);
  const date = search.date && isValidKstDate(search.date) ? search.date : today;

  return isDesktop ? (
    <DesktopView date={date} today={today} selectedId={search.selected} />
  ) : (
    <MobileView date={date} today={today} selectedId={search.selected} />
  );
}

type ViewProps = { date: KstDate; today: KstDate; selectedId: string | undefined };

function MobileView({ date, today, selectedId }: ViewProps) {
  const clock = useClock();
  const navigate = useNavigate({ from: '/admin/' });
  const list = useQuery(adminQueries.byDate(date));
  const stripStart = addDays(weekStartOf(today), -7 * STRIP_WEEKS_BEFORE);
  const stripDates = Array.from(
    { length: 7 * (1 + STRIP_WEEKS_BEFORE + STRIP_WEEKS_AFTER) },
    (_, i) => addDays(stripStart, i),
  );

  if (selectedId) {
    return (
      <DetailPanel
        id={selectedId}
        leading={
          <Link
            to="/admin"
            search={{ date }}
            aria-label="목록으로"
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

  return (
    <>
      <header className="px-5 pt-8 pb-3">
        <h1 className="text-page-title font-bold">예약</h1>
        <p className="mt-0.5 text-small text-ink-muted">
          {dateLabel(date)}
          {date === today && ' · 오늘'}
        </p>
      </header>
      <div className="border-b border-rule px-2 pb-2">
        <WeekStrip
          key={date}
          dates={stripDates}
          selected={date}
          today={today}
          onSelect={(next) => void navigate({ search: { date: next } })}
        />
      </div>
      {list.isPending ? (
        <p className="px-5 py-10 text-center text-sub text-ink-muted">불러오는 중…</p>
      ) : list.isError ? (
        <LoadFailed onRetry={() => void list.refetch()} />
      ) : (
        <AdminDayList date={date} bookings={list.data.bookings} clock={clock} />
      )}
    </>
  );
}

function DesktopView({ date, today, selectedId }: ViewProps) {
  const navigate = useNavigate({ from: '/admin/' });
  const start = weekStartOf(date);
  const dates = weekDates(start);
  const end = dates[dates.length - 1] as KstDate;
  const week = useQuery(adminQueries.byRange(start, end));
  const rooms = useQuery(roomQueries.list());
  const openQuick = useQuickBookingStore((s) => s.open);
  const goTo = (next: KstDate) => void navigate({ search: { date: next } });

  return (
    <>
      <main className="flex min-w-0 flex-1 flex-col">
        <div className="flex items-center gap-2.5 px-6 pt-5.5 pb-4">
          <h1 className="text-page-title font-bold">예약</h1>
          <div className="ml-3 flex items-center">
            <Button
              variant="ghost"
              size="icon"
              aria-label="지난주"
              onClick={() => goTo(addDays(start, -7))}
            >
              <ChevronLeft aria-hidden className="size-5" />
            </Button>
            <span className="text-body font-semibold">
              {monthDayLabel(start)} – {Number(end.slice(8))}일
            </span>
            <Button
              variant="ghost"
              size="icon"
              aria-label="다음 주"
              onClick={() => goTo(addDays(start, 7))}
            >
              <ChevronRight aria-hidden className="size-5" />
            </Button>
          </div>
          <Button variant="outline" size="sm" onClick={() => goTo(today)}>
            오늘
          </Button>
          <Button size="sm" className="ml-auto" onClick={() => openQuick()}>
            <CirclePlus aria-hidden className="size-4.5" />
            빠른 입력
          </Button>
        </div>
        <div className="flex-1 px-6 pb-6">
          {week.isError || rooms.isError ? (
            <LoadFailed
              onRetry={() => {
                void week.refetch();
                void rooms.refetch();
              }}
            />
          ) : week.data && rooms.data ? (
            <AdminWeekTable
              rooms={rooms.data.rooms}
              dates={dates}
              today={today}
              cells={bookingsByCell(week.data.bookings)}
              selectedId={selectedId}
              onQuickEntry={(roomId, day) => openQuick({ roomId, date: day })}
            />
          ) : (
            <p className="py-10 text-center text-sub text-ink-muted">불러오는 중…</p>
          )}
        </div>
      </main>
      {selectedId && (
        <aside className="sticky top-0 flex h-dvh w-90 shrink-0 flex-col overflow-y-auto border-l border-rule">
          <DetailPanel
            id={selectedId}
            leading={null}
            trailing={
              <Link
                to="/admin"
                search={{ date }}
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
