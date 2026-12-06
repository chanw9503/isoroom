import { queryOptions } from '@tanstack/react-query';

import type { KstDate } from '@shared/time/kst';

import { fetchSampleFloorView } from './sample-floor-data';

// 실제 API가 붙으면 방 목록·빈 시간 쿼리는 여러 기능이 같이 쓰므로 `api/queries/`로 옮긴다.
export const floorViewQueries = {
  all: () => ['floor-view'] as const,
  byDate: (date: KstDate) =>
    queryOptions({
      queryKey: [...floorViewQueries.all(), { date }] as const,
      queryFn: () => fetchSampleFloorView(date),
      staleTime: 30_000,
    }),
};
