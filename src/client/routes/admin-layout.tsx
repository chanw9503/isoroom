import { useQuery } from '@tanstack/react-query';
import { Outlet } from '@tanstack/react-router';

import { ApiError } from '../api/api-client';
import { AdminLoginRequired } from '../features/admin/components/admin-login-required';
import { AdminShellDesktop } from '../features/admin/components/admin-shell-desktop';
import { AdminShellMobile } from '../features/admin/components/admin-shell-mobile';
import { QuickEntryDialog } from '../features/admin/components/quick-entry-dialog';
import { adminQueries } from '../features/admin/api/admin-queries';
import { useQuickBookingStore } from '../features/admin/stores/quick-booking-store';
import { livePending } from '../features/admin/utils/pending';
import { STUDIO_NAME } from '../features/floor-view/constants';
import { useIsDesktop } from '../shared/hooks/use-is-desktop';
import { useNow } from '../shared/hooks/use-now';
import { RouteErrorState } from './route-error-state';

/**
 * 사장님 화면의 틀 (ADR 31). 먼저 지금 들어온 사장님을 묻고, 401이면 로그인 안내를 보여준다.
 * 3D 코드는 가져오지 않는다 (frontend-components.md).
 */
export function AdminLayout() {
  const isDesktop = useIsDesktop();
  const me = useQuery(adminQueries.me());
  const now = useNow();
  const openQuick = useQuickBookingStore((s) => s.open);
  // 메뉴의 입금 대기 건수. 로그인을 확인한 뒤에만 묻는다
  const pending = useQuery({ ...adminQueries.pending(), enabled: me.isSuccess });
  // 메뉴의 아트홀 접수 건수
  const inquiries = useQuery({ ...adminQueries.inquiriesByStatus('open'), enabled: me.isSuccess });
  const counts = {
    '/admin/pending': pending.data ? livePending(pending.data.bookings, now).length : 0,
    '/admin/inquiries': inquiries.data?.inquiries.length ?? 0,
  };

  if (me.error instanceof ApiError && me.error.code === 'UNAUTHENTICATED') {
    return <AdminLoginRequired />;
  }
  if (me.error) return <RouteErrorState error={me.error} reset={() => void me.refetch()} />;
  if (!me.data) return <div className="min-h-dvh" aria-busy="true" />;

  const onQuickEntry = () => openQuick();
  return (
    <>
      {isDesktop ? (
        <AdminShellDesktop
          studioName={STUDIO_NAME}
          email={me.data.email}
          counts={counts}
          onQuickEntry={onQuickEntry}
        >
          <Outlet />
        </AdminShellDesktop>
      ) : (
        <AdminShellMobile counts={counts} onQuickEntry={onQuickEntry}>
          <Outlet />
        </AdminShellMobile>
      )}
      <QuickEntryDialog />
    </>
  );
}
