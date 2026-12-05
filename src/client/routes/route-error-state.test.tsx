import { QueryClientProvider } from '@tanstack/react-query';
import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  RouterProvider,
} from '@tanstack/react-router';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';

import { ApiError } from '../api/api-client';
import { createQueryClient } from '../api/query-client';
import { RouteErrorState } from './route-error-state';

/** 페이지 필수 데이터를 처음 한 번은 못 불러오고, 두 번째에는 불러오는 화면. */
function renderPageThatFailsOnce() {
  let calls = 0;
  const rootRoute = createRootRoute();
  const pageRoute = createRoute({
    getParentRoute: () => rootRoute,
    path: '/',
    loader: () => {
      calls += 1;
      if (calls === 1) throw new ApiError({ code: 'INTERNAL', status: 500, requestId: 'req-9' });
      return { title: '방 목록' };
    },
    component: function Page() {
      return <h1>{pageRoute.useLoaderData()?.title}</h1>;
    },
    errorComponent: RouteErrorState,
  });
  const router = createRouter({
    routeTree: rootRoute.addChildren([pageRoute]),
    history: createMemoryHistory({ initialEntries: ['/'] }),
  });
  render(
    <QueryClientProvider client={createQueryClient()}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
}

describe('페이지 에러 화면', () => {
  describe('필수 데이터를 못 불러오면', () => {
    it('코드별 문구와 문의 코드를 보여준다', async () => {
      // 실행
      renderPageThatFailsOnce();

      // 확인
      expect(
        await screen.findByRole('heading', { name: '잠시 후 다시 시도해 주세요.' }),
      ).toBeVisible();
      expect(screen.getByText('문의 코드: req-9')).toBeVisible();
    });

    it('다시 시도를 누르면 데이터를 다시 불러와 페이지를 보여준다', async () => {
      // 준비
      renderPageThatFailsOnce();
      const retry = await screen.findByRole('button', { name: '다시 시도' });

      // 실행
      await userEvent.click(retry);

      // 확인
      expect(await screen.findByRole('heading', { name: '방 목록' })).toBeVisible();
    });
  });
});
