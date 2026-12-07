import { queryOptions } from '@tanstack/react-query';

import type { InquiryStatus } from '@shared/constants/booking-status';
import type { AdminBooking, AdminBookingDetail, AdminInquiry } from '@shared/schemas/admin';
import type { KstDate } from '@shared/time/kst';

import { api, parseResponse } from '@client/api/api-client';

/** 사장님 시간표는 15초 동안 새것으로 보고, 화면이 보일 때 1분마다 다시 묻는다 (data-fetching.md) */
const ADMIN_STALE_MS = 15_000;
const ADMIN_REFRESH_MS = 60_000;

type BookingList = { bookings: AdminBooking[] };

export const adminQueries = {
  all: () => ['admin'] as const,
  /** 지금 들어온 사장님. 401이면 로그인 안내 */
  me: () =>
    queryOptions({
      queryKey: [...adminQueries.all(), 'me'] as const,
      queryFn: () => parseResponse<{ email: string }>(api.api.admin.me.$get()),
      staleTime: 5 * 60_000,
    }),
  bookings: () => [...adminQueries.all(), 'bookings'] as const,
  byDate: (date: KstDate) =>
    queryOptions({
      queryKey: [...adminQueries.bookings(), { date }] as const,
      queryFn: () => parseResponse<BookingList>(api.api.admin.bookings.$get({ query: { date } })),
      staleTime: ADMIN_STALE_MS,
      refetchInterval: ADMIN_REFRESH_MS,
    }),
  byRange: (from: KstDate, to: KstDate) =>
    queryOptions({
      queryKey: [...adminQueries.bookings(), { from, to }] as const,
      queryFn: () =>
        parseResponse<BookingList>(api.api.admin.bookings.$get({ query: { from, to } })),
      staleTime: ADMIN_STALE_MS,
      refetchInterval: ADMIN_REFRESH_MS,
    }),
  /** 날짜 상관없이 기한 전 입금 대기 (기한 임박순). 메뉴의 건수도 이것으로 센다 */
  pending: () =>
    queryOptions({
      queryKey: [...adminQueries.bookings(), 'pending'] as const,
      queryFn: () => parseResponse<BookingList>(api.api.admin.bookings.pending.$get()),
      staleTime: ADMIN_STALE_MS,
      refetchInterval: ADMIN_REFRESH_MS,
    }),
  detail: (id: string) =>
    queryOptions({
      queryKey: [...adminQueries.bookings(), 'detail', { id }] as const,
      queryFn: () =>
        parseResponse<AdminBookingDetail>(api.api.admin.bookings[':id'].$get({ param: { id } })),
      staleTime: ADMIN_STALE_MS,
    }),
  inquiries: () => [...adminQueries.all(), 'inquiries'] as const,
  /** 아트홀 문의 (한 상태, 최근 접수순). 메뉴의 접수 건수도 이것으로 센다 */
  inquiriesByStatus: (status: InquiryStatus) =>
    queryOptions({
      queryKey: [...adminQueries.inquiries(), { status }] as const,
      queryFn: () =>
        parseResponse<{ inquiries: AdminInquiry[] }>(
          api.api.admin.inquiries.$get({ query: { status } }),
        ),
      staleTime: ADMIN_STALE_MS,
      refetchInterval: ADMIN_REFRESH_MS,
    }),
};
