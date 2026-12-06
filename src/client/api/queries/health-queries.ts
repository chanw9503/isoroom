import { queryOptions } from '@tanstack/react-query';

import { api, parseResponse } from '../api-client';

type HealthStatus = { status: 'ok' };

export const healthQueries = {
  all: () => ['health'] as const,
  status: () =>
    queryOptions({
      queryKey: healthQueries.all(),
      queryFn: () => parseResponse<HealthStatus>(api.api.health.$get()),
    }),
};
