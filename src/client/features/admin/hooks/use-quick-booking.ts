import { useMutation, useQueryClient } from '@tanstack/react-query';

import type { QuickBookingBody } from '@shared/schemas/admin';

import type { ClientErrorCode } from '@client/api/api-client';

import { adminQueries } from '../api/admin-queries';
import { createQuickBooking } from '../api/admin-mutations';

/** 창이 직접 안내하는 코드: 찬 시간, 입금 대기 제한·마감, 입력 오류 */
export const QUICK_HANDLED = [
  'SLOT_TAKEN',
  'PENDING_LIMIT',
  'BOOKING_CLOSED',
  'VALIDATION',
] as const satisfies readonly ClientErrorCode[];

/**
 * 빠른 입력 저장. 화면에 먼저 반영하지 않고(data-fetching.md) 서버 결과를 받은 뒤
 * 사장님 예약 데이터를 모두 새로 받는다 (성공이든 실패든 시간표가 바뀌었을 수 있다).
 */
export function useQuickBooking() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: QuickBookingBody) => createQuickBooking(body),
    meta: { handledCodes: [...QUICK_HANDLED] },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: adminQueries.bookings() });
    },
  });
}
