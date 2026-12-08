import { queryOptions } from '@tanstack/react-query';

import type { MyBookings } from '@shared/schemas/me';

import { api, parseResponse } from '@client/api/api-client';
import { meQueries } from '@client/api/queries/me-queries';

/** 로그인한 계정의 예약 (/my). 손님 정보 키 아래에 두어 로그아웃·탈퇴 때 함께 버린다 */
export const myBookingQueries = {
  list: () =>
    queryOptions({
      queryKey: [...meQueries.all(), 'bookings'] as const,
      queryFn: () => parseResponse<MyBookings>(api.api.me.bookings.$get()),
      staleTime: 0,
    }),
};
