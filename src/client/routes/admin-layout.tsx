import { useQuery } from '@tanstack/react-query';
import { Outlet } from '@tanstack/react-router';

import { ApiError } from '../api/api-client';
import { AdminLoginRequired } from '../features/admin/components/admin-login-required';
import { AdminShellDesktop } from '../features/admin/components/admin-shell-desktop';
import { AdminShellMobile } from '../features/admin/components/admin-shell-mobile';
import { adminQueries } from '../features/admin/api/admin-queries';
import { STUDIO_NAME } from '../features/floor-view/constants';
import { useIsDesktop } from '../hooks/use-is-desktop';
import { RouteErrorState } from './route-error-state';

/**
 * 사장님 화면의 틀 (ADR 31). 먼저 지금 들어온 사장님을 묻고, 401이면 로그인 안내를 보여준다.
 * 3D 코드는 가져오지 않는다 (frontend-components.md).
 */
export function AdminLayout() {
  const isDesktop = useIsDesktop();
  const me = useQuery(adminQueries.me());

  if (me.error instanceof ApiError && me.error.code === 'UNAUTHENTICATED') {
    return <AdminLoginRequired />;
  }
  if (me.error) return <RouteErrorState error={me.error} reset={() => void me.refetch()} />;
  if (!me.data) return <div className="min-h-dvh" aria-busy="true" />;

  return isDesktop ? (
    <AdminShellDesktop studioName={STUDIO_NAME} email={me.data.email}>
      <Outlet />
    </AdminShellDesktop>
  ) : (
    <AdminShellMobile>
      <Outlet />
    </AdminShellMobile>
  );
}
