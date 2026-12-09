import { type QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { RouterProvider } from '@tanstack/react-router';

import type { createAppRouter } from './router';

export type AppShellProps = {
  queryClient: QueryClient;
  router: ReturnType<typeof createAppRouter>;
};

/**
 * 앱 나무. 브라우저(App)와 빌드 때 랜딩 미리 그리기(prerender.tsx)가 같은 나무를 그려야 이어받기가 맞는다 (ADR 42).
 * 공급자를 더할 땐 여기에만 더한다.
 */
export function AppShell({ queryClient, router }: AppShellProps) {
  return (
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>
  );
}
