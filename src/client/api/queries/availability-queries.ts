import { queryOptions } from '@tanstack/react-query';

import type { Availability } from '@shared/schemas/availability';
import type { KstDate } from '@shared/time/kst';

import { api, parseResponse } from '../api-client';

/** 하루 빈 시간표. 손님 화면은 30초 동안 새것으로 보고, 화면이 보일 때 1분마다 다시 묻는다. */
export const availabilityQueries = {
  all: () => ['availability'] as const,
  byDate: (date: KstDate) =>
    queryOptions({
      queryKey: [...availabilityQueries.all(), { date }] as const,
      queryFn: () => parseResponse<Availability>(api.api.availability.$get({ query: { date } })),
      staleTime: 30_000,
      refetchInterval: 60_000,
    }),
};
