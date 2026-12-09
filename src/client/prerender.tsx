import { QueryClientProvider } from '@tanstack/react-query';
import { createMemoryHistory, RouterProvider } from '@tanstack/react-router';
import { StrictMode } from 'react';
import { renderToString } from 'react-dom/server';

import { createQueryClient } from './api/query-client';
import { createAppRouter } from './router';

/**
 * 빌드 때 랜딩(`/`)을 한 번 그린 HTML (ADR 42). scripts/prerender-landing.ts만 부르고 화면 묶음에는 들어가지 않는다.
 * 브라우저 첫 그리기(main.tsx → App)와 같은 나무로 그려야 이어받기가 맞는다.
 */
export async function renderLandingHtml(): Promise<string> {
  const queryClient = createQueryClient();
  // 빌드 중에는 API가 없다. 랜딩 loader의 미리 받기가 실패해도 다시 시도하며 빌드를 붙잡지 않게 한다
  queryClient.setDefaultOptions({ queries: { retry: false } });
  const router = createAppRouter(queryClient, {
    history: createMemoryHistory({ initialEntries: ['/'] }),
  });
  await router.load();
  const html = renderToString(
    <StrictMode>
      <QueryClientProvider client={queryClient}>
        <RouterProvider router={router} />
      </QueryClientProvider>
    </StrictMode>,
  );
  // 쿼리의 정리 타이머가 빌드 과정을 붙잡지 않게 비운다
  queryClient.clear();
  return html;
}
