import { useQuery } from '@tanstack/react-query';
import { useCallback } from 'react';

import { ApiError } from '@client/api/api-client';

import { bookingQueries } from '../api/booking-queries';

/**
 * 손님 예약 하나. 토큰이 없으면 서버에 묻지 않고 없는 예약으로 본다.
 * 토큰이 틀려도 서버는 NOT_FOUND를 준다 (예약이 있는지 알려 주지 않으려고).
 */
export function useBookingView(code: string, token: string | null) {
  const query = useQuery({
    ...bookingQueries.view(code, token ?? ''),
    enabled: token !== null,
    meta: { handledCodes: ['NOT_FOUND'] },
  });
  const isMissing =
    token === null || (query.error instanceof ApiError && query.error.code === 'NOT_FOUND');
  const { refetch } = query;
  return {
    booking: query.data,
    isMissing,
    isError: query.isError && !isMissing,
    refetch: useCallback(() => void refetch(), [refetch]),
  };
}
