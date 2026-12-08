import { Link } from '@tanstack/react-router';
import { ChevronLeft, Mail } from 'lucide-react';
import { useState } from 'react';

import { SiteFooter } from '../shared/components/site-footer';
import { SiteHeader } from '../shared/components/site-header';
import { buttonVariants } from '../shared/ui/button';
import { RecentBookingList } from '../features/booking-status/components/recent-booking-list';
import { STUDIO_NAME } from '../features/floor-view/constants';
import { useIsDesktop } from '../shared/hooks/use-is-desktop';
import { listRecentBookings } from '../shared/lib/recent-bookings';

/**
 * 내 예약 찾기 (시안 3-3·3-4). 이 기기에 남긴 예약(최근 10건)만 보여 준다.
 * 이름·연락처는 기기에 남기지 않으므로, 다른 기기에서 한 예약은 메일 링크로 연다.
 */
export function MyBookingsPage() {
  const isDesktop = useIsDesktop();
  const [bookings] = useState(() => listRecentBookings());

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
      <main className="mx-auto flex w-full max-w-[480px] flex-1 flex-col gap-6 px-5 pt-2 pb-8 lg:pt-8">
        <div>
          <h1 className="text-page-title font-bold">내 예약</h1>
          {bookings.length > 0 && (
            <p className="mt-1.5 text-sub text-ink-sub">
              이 기기에서 신청한 예약이에요. 눌러서 입금 안내와 상태를 봐요.
            </p>
          )}
        </div>

        {bookings.length > 0 ? (
          <>
            <RecentBookingList bookings={bookings} />
            <p className="text-small text-ink-muted">
              다른 기기에서 신청했다면 받은 메일의 확인 링크를 열어 주세요.
            </p>
            <Link
              to="/"
              className={buttonVariants({
                variant: 'secondary',
                size: 'cta',
                className: 'mt-auto',
              })}
            >
              층 지도로 가기
            </Link>
          </>
        ) : (
          <>
            <div className="mt-16 flex flex-col items-center gap-2.5 text-center">
              <span className="flex size-14 items-center justify-center rounded-xl bg-surface">
                <Mail aria-hidden className="size-6.5 text-ink-muted" />
              </span>
              <p className="mt-1.5 text-section font-bold">이 기기에서 신청한 예약이 없어요</p>
              <p className="text-body text-ink-sub">
                예약할 때 받은 메일의 확인 링크를 열어 주세요.
              </p>
            </div>
            <Link to="/" className={buttonVariants({ size: 'cta', className: 'mt-auto' })}>
              방 고르러 가기
            </Link>
          </>
        )}
      </main>
      <SiteFooter studioName={STUDIO_NAME} />
    </div>
  );
}
