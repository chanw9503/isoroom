import { QueryClientProvider } from '@tanstack/react-query';
import { RouterProvider } from '@tanstack/react-router';

import { createQueryClient } from './api/query-client';
import { createAppRouter } from './router';

const queryClient = createQueryClient();
/** 앱에 하나뿐인 라우터. 미리 그린 랜딩을 이어받기 전에 main.tsx가 먼저 불러 둔다 */
export const router = createAppRouter(queryClient);

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>
  );
}
