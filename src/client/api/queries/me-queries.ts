import { queryOptions, type QueryClient } from '@tanstack/react-query';

import type { Me } from '@shared/schemas/me';

import { api, ApiError, parseResponse } from '../api-client';

/** 로그인한 손님. 로그인 전이면(401) 에러가 아니라 null (ADR 38) */
async function fetchMe(): Promise<Me | null> {
  try {
    return await parseResponse<Me>(api.api.me.$get());
  } catch (error) {
    if (error instanceof ApiError && error.code === 'UNAUTHENTICATED') return null;
    throw error;
  }
}

/** 손님 계정. 로그인·로그아웃·신청 401 뒤에 이 키를 다시 묻거나 null로 바꾼다 */
export const meQueries = {
  all: () => ['me'] as const,
  detail: () =>
    queryOptions({
      queryKey: [...meQueries.all(), 'detail'] as const,
      queryFn: fetchMe,
      staleTime: 5 * 60 * 1000,
    }),
};

/**
 * 로그인이 풀림(로그아웃, 탈퇴, 401): 다시 묻지 않고 바로 로그인 전으로 바꾼다.
 * 계정 예약 같은 손님 데이터('me' 아래 키)는 지워서, 다음에 로그인한 사람에게 보이지 않게 한다.
 */
export function markSignedOut(queryClient: QueryClient): void {
  const detailKey = meQueries.detail().queryKey;
  queryClient.removeQueries({
    queryKey: meQueries.all(),
    predicate: (query) => query.queryKey[1] !== detailKey[1],
  });
  queryClient.setQueryData(detailKey, null);
}
