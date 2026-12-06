import type { QueryClient } from '@tanstack/react-query';
import { createRootRouteWithContext, createRoute, createRouter } from '@tanstack/react-router';

import { HomePage } from './routes/home-page';
import { NotFoundPage } from './routes/not-found-page';
import { RootLayout } from './routes/root-layout';
import { RouteErrorState } from './routes/route-error-state';

// 라우트는 코드로 정의한다 (파일 이름에 $roomId 같은 기호를 쓰지 않으려고).

type RouterContext = { queryClient: QueryClient };

const rootRoute = createRootRouteWithContext<RouterContext>()({
  component: RootLayout,
  notFoundComponent: NotFoundPage,
  errorComponent: RouteErrorState,
});

const homeRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/',
  component: HomePage,
});

const routeTree = rootRoute.addChildren([homeRoute]);

export function createAppRouter(queryClient: QueryClient) {
  return createRouter({
    routeTree,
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
