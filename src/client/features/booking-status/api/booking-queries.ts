import { queryOptions } from '@tanstack/react-query';

import type { BookingView } from '@shared/schemas/booking';

import { api, parseResponse } from '@client/api/api-client';

const PENDING_REFRESH_MS = 30_000;

/**
 * 손님 예약 확인. 토큰은 주소의 # 뒤에서 읽어 머리글로만 보낸다 (ADR 0026).
 * 토큰이 다르면 답도 다르므로(틀리면 NOT_FOUND) 키에 함께 둔다. 키는 이 탭의 메모리에만 있다.
 */
export const bookingQueries = {
  all: () => ['bookings'] as const,
  view: (code: string, token: string) =>
    queryOptions({
      queryKey: [...bookingQueries.all(), 'view', { code, token }] as const,
      queryFn: () =>
        parseResponse<BookingView>(
          api.api.bookings[':code'].$get(
            { param: { code } },
            { headers: { 'X-Booking-Token': token } },
          ),
        ),
      staleTime: 0,
      // 입금 대기 중일 때만 30초마다 다시 묻고, 확정·취소되면 멈춘다
      refetchInterval: (query) =>
        query.state.data?.status === 'pending_payment' ? PENDING_REFRESH_MS : false,
    }),
};
