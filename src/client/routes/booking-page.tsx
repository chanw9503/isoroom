import { getRouteApi, Link, useLocation } from '@tanstack/react-router';

import { SiteHeader } from '../shared/components/site-header';
import { Button, buttonVariants } from '../shared/ui/button';
import { BookingClosedView } from '../features/booking-status/components/booking-closed-view';
import { BookingConfirmedView } from '../features/booking-status/components/booking-confirmed-view';
import { BookingPendingView } from '../features/booking-status/components/booking-pending-view';
import { useBookingView } from '../features/booking-status/hooks/use-booking-view';
import { STUDIO_NAME } from '../features/floor-view/constants';

const bookingRoute = getRouteApi('/b/$code');

/** 주소 # 뒤의 확인 토큰 (`#t=...`). 서버 로그와 다른 사이트로 넘어가지 않게 # 뒤에 둔다 (ADR 26) */
function tokenFromHash(hash: string): string | null {
  const token = new URLSearchParams(hash.replace(/^#/, '')).get('t');
  return token || null;
}

/** 내 예약 확인 (시안 S2~S4): 입금 대기 · 확정 · 취소에 따라 다른 화면 */
export function BookingPage() {
  const { code } = bookingRoute.useParams();
  const hash = useLocation({ select: (location) => location.hash });
  const { booking, isMissing, isError, refetch } = useBookingView(code, tokenFromHash(hash));

  return (
    <div className="flex min-h-dvh flex-col">
      <SiteHeader studioName={STUDIO_NAME} />
      <main className="mx-auto flex w-full max-w-[480px] flex-1 flex-col px-5 pt-6 pb-8">
        {isMissing ? (
          <BookingMissing />
        ) : isError ? (
          <BookingLoadError onRetry={refetch} />
        ) : !booking ? (
          <div
            aria-label="예약을 불러오는 중"
            className="h-96 animate-pulse rounded-xl bg-surface"
          />
        ) : booking.status === 'pending_payment' ? (
          <BookingPendingView booking={booking} onDeadlinePassed={refetch} />
        ) : booking.status === 'confirmed' ? (
          <BookingConfirmedView booking={booking} />
        ) : (
          <BookingClosedView booking={booking} />
        )}
      </main>
    </div>
  );
}

function BookingMissing() {
  return (
    <div className="flex flex-col gap-2">
      <h1 className="text-page-title font-bold">예약을 찾을 수 없어요</h1>
      <p className="text-sub text-ink-sub">받은 메일의 링크를 끝까지 복사했는지 확인해 주세요.</p>
      <Link
        to="/rooms"
        className={buttonVariants({ variant: 'secondary', className: 'mt-4 self-start' })}
      >
        층 지도로 가기
      </Link>
    </div>
  );
}

function BookingLoadError({ onRetry }: { onRetry: () => void }) {
  return (
    <div className="flex flex-col gap-2">
      <h1 className="text-page-title font-bold">예약을 불러오지 못했어요</h1>
      <p className="text-sub text-ink-sub">잠시 후 다시 시도해 주세요.</p>
      <Button variant="secondary" className="mt-4 self-start" onClick={onRetry}>
        다시 시도
      </Button>
    </div>
  );
}
