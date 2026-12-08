import { useQuery } from '@tanstack/react-query';
import { Plus, Search } from 'lucide-react';
import { useState, type MouseEvent } from 'react';

import type { AdminBooking } from '@shared/schemas/admin';

import { Button } from '../shared/ui/button';
import { adminQueries } from '../features/admin/api/admin-queries';
import { AddBookingFab } from '../features/admin/components/add-booking-fab';
import { BookingActionDialog } from '../features/admin/components/booking-action-dialog';
import { PendingList } from '../features/admin/components/pending-list';
import { useQuickBookingStore } from '../features/admin/stores/quick-booking-store';
import { filterPending, livePending } from '../features/admin/utils/pending';
import { useClock } from '../shared/hooks/use-clock';
import { useIsDesktop } from '../shared/hooks/use-is-desktop';
import { useNow } from '../shared/hooks/use-now';

const SEARCH_LABEL = '이름 또는 연락처 끝 4자리';

/**
 * 입금 대기 (시안 A3·A4·B2): 날짜 상관없이 기한 전 입금 대기, 기한 임박순.
 * 남은 시간은 1분마다 줄고, 기한이 지난 건은 서버에 다시 묻기 전에도 목록에서 뺀다.
 */
export function AdminPendingPage() {
  const isDesktop = useIsDesktop();
  const clock = useClock();
  const now = useNow();
  const openQuick = useQuickBookingStore((s) => s.open);
  // 닫은 뒤 초점이 누른 버튼으로 돌아오게 넘긴다 (iOS는 누른 버튼에 초점을 주지 않는다)
  const handleAdd = (event: MouseEvent<HTMLButtonElement>) =>
    openQuick({ returnFocus: event.currentTarget });
  const list = useQuery(adminQueries.pending());
  const [query, setQuery] = useState('');
  const [target, setTarget] = useState<AdminBooking | null>(null);

  const live = list.data ? livePending(list.data.bookings, now) : [];
  const shown = filterPending(live, query);

  return (
    <main className="flex min-w-0 flex-1 flex-col pb-24 lg:px-6 lg:pb-0">
      <header className="flex flex-col gap-3 px-5 pt-8 pb-4 lg:flex-row lg:items-center lg:px-2 lg:pt-5.5">
        <div className="lg:flex lg:flex-1 lg:items-baseline lg:gap-3">
          <h1 className="text-page-title font-bold">입금 대기</h1>
          <p className="mt-0.5 text-small text-ink-muted">
            기한 전 {live.length}건 · 날짜 상관없이 기한 임박순
          </p>
        </div>
        <label className="flex h-control items-center gap-2.5 rounded-lg bg-surface px-4 lg:w-96">
          <Search aria-hidden className="size-5 text-ink-muted" />
          <input
            type="search"
            aria-label={SEARCH_LABEL}
            placeholder={SEARCH_LABEL}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            className="min-w-0 flex-1 bg-transparent text-body outline-none placeholder:text-ink-muted"
          />
        </label>
        {isDesktop && (
          <Button size="sm" className="h-9" onClick={handleAdd}>
            <Plus aria-hidden className="size-4.5" />
            예약 넣기
          </Button>
        )}
      </header>
      {!isDesktop && <AddBookingFab onClick={handleAdd} />}

      {list.isPending ? (
        <p className="px-5 py-10 text-center text-sub text-ink-muted">불러오는 중…</p>
      ) : list.isError ? (
        <div role="alert" className="flex flex-col items-center gap-3 px-5 py-10 text-center">
          <p className="text-sub text-ink-sub">입금 대기를 불러오지 못했어요.</p>
          <Button variant="secondary" onClick={() => void list.refetch()}>
            다시 시도
          </Button>
        </div>
      ) : live.length === 0 ? (
        <p className="px-5 py-10 text-center text-sub text-ink-muted">
          입금 대기 중인 예약이 없어요
        </p>
      ) : shown.length === 0 ? (
        <p className="px-5 py-10 text-center text-sub text-ink-muted">찾는 입금 대기가 없어요</p>
      ) : (
        <PendingList bookings={shown} clock={clock} onConfirm={setTarget} />
      )}

      <BookingActionDialog booking={target} kind="confirm" onClose={() => setTarget(null)} />
    </main>
  );
}
