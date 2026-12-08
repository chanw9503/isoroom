import { useQuery } from '@tanstack/react-query';
import { Link } from '@tanstack/react-router';
import { ChevronLeft } from 'lucide-react';
import { useState } from 'react';

import { meQueries } from '../api/queries/me-queries';
import { SiteFooter } from '../shared/components/site-footer';
import { SiteHeader } from '../shared/components/site-header';
import { buttonVariants } from '../shared/ui/button';
import { CustomerGate } from '../features/auth/components/customer-gate';
import { WithdrawButton } from '../features/auth/components/withdraw-button';
import { useBookingFlowStore } from '../features/booking-flow/stores/booking-flow-store';
import { myBookingQueries } from '../features/booking-status/api/my-booking-queries';
import { RecentBookingList } from '../features/booking-status/components/recent-booking-list';
import { STUDIO_NAME } from '../features/floor-view/constants';
import { useIsDesktop } from '../shared/hooks/use-is-desktop';
import { listRecentBookings } from '../shared/lib/recent-bookings';
import { useClock } from '../shared/hooks/use-clock';
import { splitBookings } from '../features/booking-status/utils/split-bookings';
import type { MyBookings } from '@shared/schemas/me';

/**
 * 내 예약 (ADR 38, 시안 D·E). 로그인하면 이 계정으로 한 예약을 어느 기기에서든 본다.
 * 로그인 전이면 같은 자리에 이메일 코드 로그인과, 이 기기에 남긴 예약(로그인 전에 한 예약)을 보여 준다.
 */
export function MyBookingsPage() {
  const isDesktop = useIsDesktop();
  const clearDrafts = useBookingFlowStore((state) => state.clearDrafts);
  const { data: me } = useQuery(meQueries.detail());

  return (
    <div className="flex min-h-dvh flex-col">
      {isDesktop ? (
        <SiteHeader studioName={STUDIO_NAME} />
      ) : (
        <div className="flex h-13 items-center pl-1">
          <Link
            to="/"
            aria-label="층 지도로"
            className={buttonVariants({ variant: 'ghost', size: 'icon', className: 'text-ink' })}
          >
            <ChevronLeft aria-hidden className="size-5.5" />
          </Link>
        </div>
      )}
      <main className="mx-auto flex w-full max-w-[480px] flex-1 flex-col gap-8 px-5 pt-2 pb-8 lg:pt-8">
        <CustomerGate purpose="내 예약" headingLevel="h1" onSignedOut={clearDrafts}>
          {({ account }) => (
            <div className="flex flex-1 flex-col gap-6">
              <h1 className="text-page-title font-bold">내 예약</h1>
              {account}
              <AccountBookings />
              <WithdrawButton onWithdrawn={clearDrafts} />
            </div>
          )}
        </CustomerGate>
        {me === null && <DeviceBookings />}
      </main>
      <SiteFooter studioName={STUDIO_NAME} />
    </div>
  );
}

/** 이 계정으로 한 예약. 날짜가 늦은 것부터 */
function AccountBookings() {
  const { data, isPending, isError, refetch } = useQuery(myBookingQueries.list());

  if (isPending) {
    return (
      <output className="block h-48 animate-pulse rounded-xl bg-surface">
        <span className="sr-only">예약을 불러오는 중</span>
      </output>
    );
  }
  if (isError) {
    return (
      <div role="alert" className="flex flex-col items-start gap-3">
        <p className="text-sub text-ink-sub">예약을 불러오지 못했어요.</p>
        <button
          type="button"
          onClick={() => void refetch()}
          className={buttonVariants({ variant: 'secondary' })}
        >
          다시 시도
        </button>
      </div>
    );
  }
  if (data.bookings.length === 0) {
    return (
      <div className="flex flex-col items-start gap-4">
        <p className="text-body text-ink-sub">이 계정으로 신청한 예약이 없어요</p>
        <Link to="/" className={buttonVariants({ size: 'cta' })}>
          방 고르러 가기
        </Link>
      </div>
    );
  }
  return <SplitBookings bookings={data.bookings} />;
}

/** 다가오는 예약을 위에, 지난·취소된 예약을 아래에 (시안 E) */
function SplitBookings({ bookings }: { bookings: MyBookings['bookings'] }) {
  const clock = useClock();
  const { upcoming, past } = splitBookings(bookings, clock.now());
  return (
    <div className="flex flex-col gap-6">
      <section aria-labelledby="upcoming-bookings" className="flex flex-col gap-3">
        <h2 id="upcoming-bookings" className="text-section font-bold">
          다가오는 예약
        </h2>
        {upcoming.length > 0 ? (
          <RecentBookingList bookings={upcoming} label="다가오는 예약" />
        ) : (
          <p className="text-sub text-ink-sub">다가오는 예약이 없어요</p>
        )}
      </section>
      {past.length > 0 && (
        <section aria-labelledby="past-bookings" className="flex flex-col gap-3">
          <h2 id="past-bookings" className="text-section font-bold">
            지난·취소된 예약
          </h2>
          <RecentBookingList bookings={past} label="지난·취소된 예약" />
        </section>
      )}
    </div>
  );
}

/** 로그인 전에 이 기기에서 한 예약 (최근 10건). 이름·연락처는 기기에 남기지 않는다 */
function DeviceBookings() {
  const [bookings] = useState(() => listRecentBookings());
  if (bookings.length === 0) return null;
  return (
    <section aria-labelledby="device-bookings" className="flex flex-col gap-3">
      <h2 id="device-bookings" className="text-section font-bold">
        이 기기에서 신청한 예약
      </h2>
      <RecentBookingList bookings={bookings} label="이 기기의 예약" />
      <p className="text-small text-ink-muted">
        다른 기기에서 신청했다면 받은 메일의 확인 링크를 열어 주세요.
      </p>
    </section>
  );
}
