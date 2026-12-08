import { MutationCache, QueryCache, QueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';

import { ApiError } from './api-client';
import { toMessage } from './error-messages';
import { markSignedOut, meQueries } from './queries/me-queries';

const MAX_QUERY_RETRIES = 2;

/** 조회는 서버 문제(5xx)나 연결 문제일 때만 두 번까지 다시 시도한다. 4xx는 다시 해도 같다. */
export function shouldRetryQuery(failureCount: number, error: ApiError): boolean {
  const retriable = error.code === 'NETWORK' || error.status >= 500;
  return retriable && failureCount < MAX_QUERY_RETRIES;
}

export function createQueryClient(): QueryClient {
  const queryClient: QueryClient = new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 30_000,
        retry: shouldRetryQuery,
      },
      // 예약 같은 저장은 자동으로 다시 보내지 않는다 (사람이 다시 누를 때만)
      mutations: { retry: false },
    },
    queryCache: new QueryCache({
      // 첫 로딩 실패는 그 자리 에러 화면이 보여준다. 이미 보여주던 데이터가 있을 때만 토스트.
      onError: (error, query) => {
        // 손님 데이터('me' 아래)를 묻다 로그인이 풀렸으면 바로 로그인 전으로 (ADR 38)
        if (
          error instanceof ApiError &&
          error.code === 'UNAUTHENTICATED' &&
          query.queryKey[0] === meQueries.all()[0]
        ) {
          markSignedOut(queryClient);
          return;
        }
        if (query.state.data !== undefined) toast.error(toMessage(error));
      },
    }),
    mutationCache: new MutationCache({
      onError: (error, _variables, _context, mutation) => {
        const meta = mutation.meta;
        if (meta?.silent) return;
        if (error instanceof ApiError && meta?.handledCodes?.includes(error.code)) return;
        toast.error(toMessage(error));
      },
    }),
  });
  return queryClient;
}
