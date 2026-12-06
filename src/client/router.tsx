import type { QueryClient } from '@tanstack/react-query';
import {
  createRootRouteWithContext,
  createRoute,
  createRouter,
  type RouterHistory,
} from '@tanstack/react-router';

import { HomePage } from './routes/home-page';
import { NotFoundPage } from './routes/not-found-page';
import { RoomPage } from './routes/room-page';
import { RootLayout } from './routes/root-layout';
import { RouteErrorState } from './routes/route-error-state';

// 라우트는 코드로 정의한다 (파일 이름에 $roomId 같은 기호를 쓰지 않으려고).

type RouterContext = { queryClient: QueryClient };

const rootRoute = createRootRouteWithContext<RouterContext>()({
  component: RootLayout,
  notFoundComponent: NotFoundPage,
  errorComponent: RouteErrorState,
});

/** 고른 날짜·시간 (`?date=2026-12-06&hour=19`). 고를 수 있는 값인지는 화면이 지금 시각으로 다시 본다. */
type WhenSearch = { date?: string; hour?: number };

function validateWhenSearch(search: Record<string, unknown>): WhenSearch {
  return {
    date: typeof search.date === 'string' ? search.date : undefined,
    hour: typeof search.hour === 'number' ? search.hour : undefined,
  };
}

const homeRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/',
  validateSearch: validateWhenSearch,
  component: HomePage,
});

const roomRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/rooms/$roomId',
  validateSearch: validateWhenSearch,
  component: RoomPage,
});

const routeTree = rootRoute.addChildren([homeRoute, roomRoute]);

export function createAppRouter(
  queryClient: QueryClient,
  options: { history?: RouterHistory } = {},
) {
  return createRouter({
    routeTree,
    history: options.history,
    context: { queryClient },
    // 페이지 에러는 그 페이지 자리에 보여준다 (루트 레이아웃·토스트는 남음)
    defaultErrorComponent: RouteErrorState,
    defaultPreload: 'intent',
    // 미리 불러온 데이터의 신선도는 TanStack Query가 관리한다
    defaultPreloadStaleTime: 0,
  });
}

declare module '@tanstack/react-router' {
  interface Register {
    router: ReturnType<typeof createAppRouter>;
  }
}
